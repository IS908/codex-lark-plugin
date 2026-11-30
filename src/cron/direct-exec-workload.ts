import type {
  DurableRunDeliveryRequest,
  DurableRunFailure,
  DurableRunInterruptedAttempt,
  DurableRunPreflight,
  DurableRunRecord,
  DurableRunTransition,
  DurableRunWorkloadClaim,
  DurableRunWorkloadContext,
} from '../domain/durable-run.js';
import type {
  DurableRunPersistedStateFailure,
  DurableRunUnclaimableReason,
  DurableRunWorkload,
} from '../ports/durable-run.js';
import { isRetrySafeCodexExecPreStartError } from '../codex-exec.js';
import {
  CronJobRunDiagnostics,
  formatCronJobDiagnostics,
  sanitizeDiagnosticText,
} from '../cronjob-diagnostics.js';
import type { JobFile } from '../job-contracts.js';
import { CRON_IMAGE_DELIVERY_WINDOW_MS, hasCronImageSignature } from '../domain/cron-image.js';
import {
  CRON_RUN_STATE_VERSION,
  completedCronStatePreflight,
  parseCronRunInput,
  parseCronRunState,
  type CronPromptExecution,
  parseCronArtifacts,
  parseCronImageReferences,
  type CronArtifactPayload,
  type CronImagePayload,
  type CronPromptExecutor,
  type CronRunInput,
  type CronRunState,
  type CronTerminalPayload,
} from './contracts.js';

export interface CronPromptWorkloadOptions {
  executor: CronPromptExecutor;
  now?: () => Date;
}

export class CronPromptWorkload implements DurableRunWorkload<CronRunInput, CronRunState, CronPromptExecution> {
  readonly kind = 'cron_prompt';

  constructor(private readonly options: CronPromptWorkloadOptions) {}

  parseInput(value: unknown, version: number): CronRunInput {
    return parseCronRunInput(value, version, 'prompt');
  }

  parseState(value: unknown, version: number): CronRunState {
    return parseCronRunState(value, version);
  }

  async preflight(
    context: DurableRunWorkloadContext<CronRunInput, CronRunState>,
  ): Promise<DurableRunPreflight> {
    const completed = completedCronStatePreflight(context.state);
    if (completed) return completed;
    if (context.input.managedWorkspaceFailure) {
      return { action: 'transition', transition: managedAdmissionFailure({ run: context }, context.input) };
    }
    return { action: 'execute' };
  }

  async execute(
    claim: DurableRunWorkloadClaim<CronRunInput, CronRunState>,
    signal: AbortSignal,
  ): Promise<CronPromptExecution> {
    const job = promptJob(claim.run.input);
    try {
      signal.throwIfAborted();
      if (claim.run.input.managedWorkspaceFailure) {
        return failedExecution(job, claim.run.runId, new Error(claim.run.input.managedWorkspaceFailure));
      }
      const managedWorkspace = claim.run.input.managedWorkspace;
      return await this.options.executor({ runId: claim.run.runId, job,
        ...(managedWorkspace ? { managedWorkspace } : {}),
      }, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      return {
        ...failedExecution(job, claim.run.runId, error),
        ...(isRetrySafeCodexExecPreStartError(error) ? { retrySafe: true } : {}),
      };
    }
  }

  reduce(
    claim: DurableRunWorkloadClaim<CronRunInput, CronRunState>,
    execution: CronPromptExecution,
  ): DurableRunTransition {
    const normalized = normalizeExecution(claim.run.input, claim.run.runId, execution);
    if (
      normalized.runStatus === 'failed'
      && normalized.retrySafe === true
      && claim.attempt.ordinal < claim.run.maxAttempts
    ) {
      const reason = sanitizeDiagnosticText(
        normalized.failureReason ?? 'CronJob prompt execution failed.',
        1000,
      );
      return {
        status: 'waiting_retry',
        stateVersion: claim.run.stateVersion,
        state: claim.run.state,
        nextRunAt: new Date(
          (this.options.now ?? (() => new Date()))().getTime()
          + executionRetryDelayMs(claim.attempt.ordinal),
        ).toISOString(),
        errorCode: 'cron_prompt_transient',
        errorSummary: reason,
        failure: {
          category: 'transient',
          retrySafety: 'safe',
          capabilityAvailable: true,
          operationRisk: 'pure',
          hints: ['Retry the CronJob execution after the transient pre-execution failure.'],
          failedStep: 'codex_exec_start',
          diagnostic: reason,
          fingerprint: `cron-prompt-transient:${reason.slice(0, 80)}`.slice(0, 128),
        },
        attempt: {
          outcome: 'transient_failure',
          operationRisk: 'pure',
          errorCode: 'cron_prompt_transient',
          errorSummary: reason,
        },
      };
    }
    const reportType: 'job_result' | 'error_report' =
      normalized.runStatus === 'success' ? 'job_result' : 'error_report';
    const commit = {
      kind: 'prompt' as const,
      report: normalized.report,
      runStatus: normalized.runStatus,
      reportType,
      failureReason: normalized.failureReason,
      diagnostics: normalized.diagnostics,
      ...(normalized.artifacts ? { artifacts: normalized.artifacts } : {}),
      ...(normalized.images ? { images: normalized.images.map((image) => image.reference) } : {}),
    };
    const failed = normalized.runStatus === 'failed';
    const imagesExpireAt = new Date((this.options.now?.() ?? new Date()).getTime() + CRON_IMAGE_DELIVERY_WINDOW_MS).toISOString();
    return {
      status: failed ? 'failed' : 'completed',
      stateVersion: CRON_RUN_STATE_VERSION,
      state: { schemaVersion: 1, phase: 'completed', commit } satisfies CronRunState,
      ...(failed
        ? {
            errorCode: 'cron_prompt_failed',
            errorSummary: sanitizeDiagnosticText(normalized.failureReason ?? 'CronJob prompt failed.', 1000),
          }
        : {}),
      attempt: {
        outcome: normalized.runStatus,
        operationRisk: 'unknown',
        ...(failed
          ? {
              errorCode: 'cron_prompt_failed',
              errorSummary: sanitizeDiagnosticText(normalized.failureReason ?? 'CronJob prompt failed.', 1000),
            }
          : {}),
      },
      deliveries: [
        promptDelivery(claim, claim.run.input, normalized, reportType),
        ...(normalized.artifacts ?? []).map((artifact, index): DurableRunDeliveryRequest => ({
          kind: 'cron_artifact', eventKey: `cron_artifact:${index}`, attemptId: claim.attempt.attemptId,
          idempotencyKey: `cron:${claim.run.runId}:artifact:${index}`, route: claim.run.route,
          payload: {
            schemaVersion: 1, jobId: claim.run.input.job.id, jobCreatedAt: claim.run.input.job.createdAt,
            jobRevision: claim.run.input.job.revision, index, artifact,
          } satisfies CronArtifactPayload,
        })),
        ...(normalized.images ?? []).map((image, index): DurableRunDeliveryRequest => ({
          kind: 'cron_image', eventKey: `cron_image:${index}`, attemptId: claim.attempt.attemptId,
          idempotencyKey: `cron:${claim.run.runId}:image:${index}`, route: claim.run.route,
          payload: {
            schemaVersion: 1, jobId: claim.run.input.job.id, jobCreatedAt: claim.run.input.job.createdAt,
            jobRevision: claim.run.input.job.revision, index, image: image.reference, expiresAt: imagesExpireAt,
          } satisfies CronImagePayload,
          attachment: image.content,
        })),
      ],
    };
  }

  recoverInterruptedAttempt(context: DurableRunInterruptedAttempt): DurableRunTransition {
    const input = this.parseInput(context.claim.run.input, context.claim.run.inputVersion);
    if (input.managedWorkspaceFailure) return managedAdmissionFailure(context.claim, input);
    if (
      context.executionPhase !== 'execution_started'
      && context.claim.attempt.ordinal >= context.claim.run.maxAttempts
    ) {
      const reason = 'The CronJob exhausted its execution attempt budget before a report could be committed.';
      const execution = failedExecution(
        promptJob(input),
        context.claim.run.runId,
        new Error(reason),
      );
      return {
        status: 'failed',
        stateVersion: CRON_RUN_STATE_VERSION,
        state: {
          schemaVersion: 1,
          phase: 'completed',
          commit: {
            kind: 'prompt',
            report: execution.report,
            runStatus: 'failed',
            reportType: 'error_report',
            failureReason: reason,
            diagnostics: execution.diagnostics,
          },
        } satisfies CronRunState,
        errorCode: 'cron_attempts_exhausted',
        errorSummary: reason,
        attempt: {
          outcome: 'attempts_exhausted',
          operationRisk: 'pure',
          errorCode: 'cron_attempts_exhausted',
          errorSummary: reason,
        },
        deliveries: [promptDelivery(context.claim, input, execution, 'error_report')],
      };
    }
    if (context.executionPhase !== 'execution_started') {
      return {
        status: 'recovering',
        stateVersion: context.claim.run.stateVersion,
        state: context.claim.run.state,
        nextRunAt: context.recoveredAt,
        attempt: { outcome: 'interrupted_before_execution', operationRisk: 'pure' },
      };
    }
    return interruptedPromptTransition(context.claim, input);
  }

  terminalizeExpiredAttempt(
    claim: DurableRunWorkloadClaim<CronRunInput, CronRunState>,
  ): DurableRunTransition {
    return claim.run.input.managedWorkspaceFailure
      ? managedAdmissionFailure(claim, claim.run.input)
      : interruptedPromptTransition(claim, claim.run.input);
  }

  terminalizeUnclaimable(
    run: DurableRunRecord,
    reason: DurableRunUnclaimableReason,
  ): DurableRunPersistedStateFailure {
    const input = this.parseInput(run.input, run.inputVersion);
    if (input.managedWorkspaceFailure) return managedAdmissionFailure({ run }, input);
    const detail = reason === 'expired'
      ? 'The CronJob reached its maximum run age before a report could be committed.'
      : 'The CronJob exhausted its execution attempt budget before a report could be committed.';
    const execution = failedExecution(promptJob(input), run.runId, new Error(detail));
    return {
      errorCode: reason === 'expired' ? 'cron_run_expired' : 'cron_attempts_exhausted',
      errorSummary: detail,
      stateVersion: CRON_RUN_STATE_VERSION,
      state: {
        schemaVersion: 1,
        phase: 'completed',
        commit: {
          kind: 'prompt',
          report: execution.report,
          runStatus: 'failed',
          reportType: 'error_report',
          failureReason: detail,
          diagnostics: execution.diagnostics,
        },
      } satisfies CronRunState,
      deliveries: [promptDelivery({ run }, input, execution, 'error_report')],
    };
  }
}

function managedAdmissionFailure(
  claim: { run: { runId: string; route: unknown }; attempt?: { attemptId: string } }, input: CronRunInput,
) {
  const reason = input.managedWorkspaceFailure!;
  const execution = failedExecution(promptJob(input), claim.run.runId, new Error(reason), 'prepare_prompt');
  const errorCode = 'cron_managed_workspace_admission_failed';
  return {
    status: 'failed',
    stateVersion: CRON_RUN_STATE_VERSION,
    state: {
      schemaVersion: 1,
      phase: 'completed',
      commit: {
        kind: 'prompt', report: execution.report, runStatus: 'failed', reportType: 'error_report',
        failureReason: execution.failureReason, diagnostics: execution.diagnostics,
      },
    } satisfies CronRunState,
    errorCode,
    errorSummary: execution.failureReason ?? errorCode,
    attempt: { outcome: 'failed', operationRisk: 'pure', errorCode, errorSummary: execution.failureReason ?? errorCode },
    deliveries: [promptDelivery(claim, input, execution, 'error_report')],
  } satisfies DurableRunTransition;
}

function executionRetryDelayMs(attemptOrdinal: number): number {
  return Math.min(120_000, 30_000 * 2 ** Math.max(0, attemptOrdinal - 1));
}

function interruptedPromptTransition(
  claim: {
    run: { runId: string; route: unknown };
    attempt: { attemptId: string };
  },
  input: CronRunInput,
): DurableRunTransition {
    const reason = 'The CronJob execution was interrupted after Codex started, so the external outcome is unknown.';
    const execution = failedExecution(promptJob(input), claim.run.runId, new Error(reason));
    const failure: DurableRunFailure = {
      category: 'unknown',
      retrySafety: 'unknown',
      capabilityAvailable: true,
      operationRisk: 'unknown',
      hints: ['Confirm the prior Codex execution outcome before retrying this CronJob.'],
      failedStep: 'codex_exec',
      diagnostic: reason,
      fingerprint: `cron-interrupted:${claim.run.runId}`,
    };
    return {
      status: 'blocked',
      stateVersion: CRON_RUN_STATE_VERSION,
      state: {
        schemaVersion: 1,
        phase: 'completed',
        commit: {
          kind: 'prompt',
          report: execution.report,
          runStatus: 'failed',
          reportType: 'error_report',
          failureReason: reason,
          diagnostics: execution.diagnostics,
        },
      } satisfies CronRunState,
      errorCode: 'cron_execution_outcome_unknown',
      errorSummary: reason,
      failure,
      attempt: {
        outcome: 'interrupted_unknown',
        operationRisk: 'unknown',
        errorCode: 'cron_execution_outcome_unknown',
        errorSummary: reason,
      },
      deliveries: [promptDelivery(claim, input, execution, 'error_report')],
    };
}

function normalizeExecution(
  input: CronRunInput,
  runId: string,
  execution: CronPromptExecution,
): CronPromptExecution {
  if (execution.images !== undefined) {
    try {
      if (execution.runStatus !== 'success' || execution.images.some(({ reference, content }) => !hasCronImageSignature(reference.name, content))) {
        throw new Error('Invalid image admission.');
      }
      parseCronImageReferences(execution.images.map((image) => image.reference));
    } catch {
      return failedExecution(promptJob(input), runId, new Error('Cron image registration was invalid.'));
    }
  }
  if (execution.artifacts !== undefined) {
    try {
      if (!input.managedWorkspace || execution.runStatus !== 'success') throw new Error('Invalid artifact admission.');
      parseCronArtifacts(execution.artifacts);
    } catch {
      return failedExecution(promptJob(input), runId, new Error('Cron artifact registration was invalid.'));
    }
  }
  if (execution.runStatus === 'success' && !execution.report.trim()) {
    return failedExecution(promptJob(input), runId, new Error('CronJob prompt produced no visible report.'));
  }
  if (execution.runStatus === 'failed' && !execution.failureReason?.trim()) {
    return { ...execution, failureReason: 'CronJob prompt failed lifecycle validation.' };
  }
  return execution;
}

function promptDelivery(
  claim: { run: { runId: string; route: unknown }; attempt?: { attemptId: string } },
  input: CronRunInput,
  execution: CronPromptExecution,
  reportType: 'job_result' | 'error_report',
): DurableRunDeliveryRequest {
  const job = input.job;
  const payload: CronTerminalPayload = {
    schemaVersion: 1,
    kind: 'report',
    jobId: job.id,
    jobCreatedAt: job.createdAt,
    jobRevision: job.revision,
    report: execution.report,
    reportType,
    runStatus: execution.runStatus,
    failureReason: execution.failureReason,
    diagnostics: execution.diagnostics,
  };
  return {
    kind: 'cron_terminal',
    ...(claim.attempt ? { attemptId: claim.attempt.attemptId } : {}),
    idempotencyKey: `cron:${claim.run.runId}:terminal`,
    route: claim.run.route,
    payload,
  };
}

function promptJob(input: CronRunInput) {
  const job = input.job;
  if (job.type !== 'prompt' || !job.prompt?.trim()) throw new Error('Cron prompt must not be empty.');
  return { ...job, type: 'prompt' as const, prompt: job.prompt };
}

function failedExecution(
  job: ReturnType<typeof promptJob>,
  runId: string,
  error: unknown,
  stage: 'prepare_prompt' | 'codex_exec' = 'codex_exec',
): CronPromptExecution {
  const reason = sanitizeDiagnosticText(error instanceof Error ? error.message : String(error), 1000)
    || 'CronJob prompt execution failed.';
  const diagnostics = new CronJobRunDiagnostics({
    job: snapshotAsJobFile(job),
    runId,
    timeoutMs: 0,
  });
  diagnostics.failStage(stage, error);
  const snapshot = diagnostics.finish('failed', error);
  const report = [
    `CronJob "${sanitizeDiagnosticText(job.name, 200)}" failed before a complete report could be delivered.`,
    '',
    `Job ID: ${job.id}`,
    `Reason: ${reason}`,
    '',
    formatCronJobDiagnostics(snapshot),
  ].join('\n');
  return { report, runStatus: 'failed', failureReason: reason, diagnostics: snapshot };
}

function snapshotAsJobFile(job: ReturnType<typeof promptJob>): JobFile {
  return {
    meta: {
      id: job.id,
      revision: job.revision,
      name: job.name,
      type: 'prompt',
      schedule: job.schedule,
      schedule_human: job.scheduleHuman,
      timezone: job.timezone,
      prompt: job.prompt,
      target_chat_id: job.targetChatId,
      origin_chat_id: job.originChatId,
      ...(job.model ? { model: job.model } : {}),
      status: 'active',
      created_by: job.createdBy,
      created_at: job.createdAt,
    },
    runtime: {
      last_run_at: null,
      next_run_at: job.scheduledOccurrence ?? job.createdAt,
      run_count: 0,
      last_error: null,
    },
  };
}
