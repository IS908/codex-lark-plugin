import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AckReactionTracker } from '../src/ack-reactions.js';
import { appConfig } from '../src/config.js';
import { createCronDelivery } from '../src/cron/delivery.js';
import { CronPromptWorkload } from '../src/cron/direct-exec-workload.js';
import { createCronPromptExecutor } from '../src/cron/prompt-executor.js';
import type { CronRunInput } from '../src/cron/contracts.js';
import { SqliteDurableRunRepository } from '../src/durable-run/sqlite-repository.js';
import { IdentitySession } from '../src/identity-session.js';
import { materializeDurableRunWorkloadClaim, materializeDurableRunWorkloadContext } from '../src/ports/durable-run.js';
import { sendFeishuReply, type ReplyRequest } from '../src/reply-sender.js';
import type { LarkTransportSendRequest } from '../src/lark-transport-contracts.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFuoAAAAASUVORK5CYII=', 'base64');
const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'cron-image-')));
const now = '2026-12-01T00:00:00.000Z';
const later = '2026-12-01T00:01:00.000Z';
const job = {
  id: 'chart', createdAt: '2026-11-30T00:00:00.000Z', revision: 2,
  type: 'prompt', name: 'Chart', prompt: 'Produce a text report and attach the chart with send_message.',
  schedule: '0 8 * * *', scheduleHuman: 'daily', timezone: 'Asia/Singapore',
  targetChatId: 'oc_target', originChatId: 'oc_other', createdBy: 'ou_creator',
} satisfies CronRunInput['job'];
const route = { kind: 'cron_job', targetChatId: job.targetChatId, originChatId: job.originChatId,
  jobId: job.id, jobName: job.name, createdAt: job.createdAt, revision: job.revision };

try {
  appConfig.codexExecCwd = root;
  appConfig.codexExecSandbox = 'workspace-write';
  appConfig.managedWorkspaceConfigPath = path.join(root, 'no-managed-storage.json');
  for (const mode of ['success', 'invalid_path', 'invalid_name', 'invalid_bytes', 'upload_failed', 'send_failed',
    'no_receipt', 'report_failed', 'interrupted_send', 'expired', 'late_upload', 'send_retry_exhausted'] as const) {
    const databasePath = path.join(root, `${mode}.sqlite`);
    const invalid = ['invalid_path', 'invalid_name', 'invalid_bytes'].includes(mode);
    let repository = await SqliteDurableRunRepository.open({ databasePath });
    try {
      let staging: string | undefined;
      const executor = createCronPromptExecutor({
        identitySession: new IdentitySession(),
        sessionStore: { async get() { return null; }, async set() {}, async delete() {} },
        useCodexSessions: false,
        runCodexExec: async (request) => {
          assert.match(request.prompt, /"type":"register_cron_image"/);
          assert.match(request.prompt, /If the saved job prompt asks for send_message.*use register_cron_image instead/);
          assert.doesNotMatch(request.prompt, /"type":"send_message"/);
          assert.equal(request.extraEnv?.LARK_MANAGED_ARTIFACTS_DIR, undefined);
          staging = request.extraEnv?.LARK_CRON_IMAGE_DIR;
          assert.ok(staging && request.actions);
          if (mode === 'invalid_path') {
            const outside = path.join(root, 'not-a-run-image.png');
            await fs.writeFile(outside, png);
            await fs.symlink(outside, path.join(staging, 'chart.png'));
          } else {
            await fs.writeFile(path.join(staging, 'chart.png'), mode === 'invalid_bytes' ? 'not an image' : png);
          }
          await fs.appendFile(request.actions.filePath, JSON.stringify({ version: 1,
            token: request.actions.token, type: 'lark_action_request',
            actions: [{ type: 'register_cron_image', name: mode === 'invalid_name' ? '../chart.png' : 'chart.png' }] }) + '\n');
          return { text: 'Text report' };
        },
      });
      const workload = new CronPromptWorkload({ executor, now: () => new Date(now) });
      await repository.create({
        runId: `cron_${mode}`, workloadKind: 'cron_prompt', idempotencyKey: `run_${mode}`,
        inputVersion: 1, input: { schemaVersion: 1, job }, stateVersion: 1,
        state: { schemaVersion: 1, phase: 'admitted' }, route, actorOpenId: job.createdBy,
        createdAt: now, nextRunAt: now, expiresAt: later, maxAttempts: 1,
      });
      const raw = await repository.claimDue(['cron_prompt'], 'executor', now, later);
      assert.ok(raw);
      const claim = materializeDurableRunWorkloadClaim(raw, materializeDurableRunWorkloadContext(workload, raw.run));
      assert.equal(await repository.markExecutionStarted(raw, now), 'committed');
      const result = await workload.execute(claim, new AbortController().signal);
      const transition = workload.reduce(claim, result);
      assert.ok(staging, result.report);
      await assert.rejects(fs.stat(staging), { code: 'ENOENT' });
      assert.equal(transition.deliveries?.length, invalid ? 1 : 2);
      assert.equal(await repository.commitTransition(raw, transition, now), 'committed');
      repository.close();
      if (mode === 'invalid_path') {
        const previous = new DatabaseSync(databasePath);
        try {
          previous.exec('DROP TRIGGER durable_outbox_discard_terminal_attachment; DROP TABLE durable_outbox_attachments; PRAGMA user_version = 11;');
        } finally { previous.close(); }
      }
      repository = await SqliteDurableRunRepository.open({ databasePath });

      const sent: ReplyRequest[] = [];
      const transportSends: LarkTransportSendRequest[] = [];
      let clock = now;
      let imageClock: string | undefined;
      let uploadCount = 0;
      let imageSendStarted = false;
      let simulatedCrash = false;
      let refundedClaim = false;
      const delivery = createCronDelivery({
        now: () => new Date(imageClock ?? clock),
        images: { repository, uploadImage: async (bytes) => {
          uploadCount++;
          assert.deepEqual(bytes, png);
          if (mode === 'late_upload') imageClock = '2026-12-02T00:00:01.000Z';
          return mode === 'upload_failed' ? undefined : 'img_chart';
        } },
        sendReply: async (request) => {
          sent.push(request);
          if (!request.rawMessage && mode === 'report_failed') return { isError: true, statusText: 'report rejected', sentCount: 0 };
          if (request.rawMessage && mode === 'send_failed') return { isError: true, statusText: 'rejected', sentCount: 0 };
          if (request.rawMessage && mode === 'send_retry_exhausted') throw Object.assign(new Error('rate limited'), { status: 429 });
          if (request.rawMessage && mode === 'no_receipt') return { statusText: 'no receipt', sentCount: 1 };
          if (mode === 'success') return sendFeishuReply({
            client: {} as any,
            transport: {
              async getChatMembers() { return []; },
              async sendMessage(input: LarkTransportSendRequest) {
                transportSends.push(input);
                return { messageId: request.rawMessage ? 'om_chart' : 'om_report' };
              },
            } as any,
            ackReactions: new AckReactionTracker(),
            botMessageTracker: { add() {} } as any,
            conversationBuffer: { record() {} } as any,
            latestMessageTracker: { getLatest() { throw new Error('Cron must not infer an unrelated reply target'); } } as any,
          }, request);
          return { statusText: 'sent', sentCount: 1, messageIds: [request.rawMessage ? 'om_chart' : 'om_report'] };
        },
      });
      const outcomes = new Map();
      for (let i = 0; i < 6; i++) {
        const lag = mode === 'expired' ? 25 * 60 * 60_000 : 0;
        const interval = mode === 'send_retry_exhausted' ? 5 * 60_000 : 2000;
        clock = new Date(Date.parse(now) + lag + i * interval).toISOString();
        const lease = new Date(Date.parse(clock) + 1500).toISOString();
        const pending = await repository.claimDelivery(['cron_prompt'], 'sender', clock, lease);
        if (!pending) continue;
        if (pending.kind === 'cron_image' && mode === 'send_retry_exhausted' && pending.attemptCount === 3 && !refundedClaim) {
          assert.equal(await repository.commitDelivery(pending, {
            status: 'retry', errorCode: 'shutdown', errorSummary: 'Not sent', refundAttemptCount: true,
          }, clock), 'committed');
          const remaining = await repository.getDeliverySnapshot(pending.runId, 'cron_image');
          assert.equal(remaining?.attemptCount, 2);
          refundedClaim = true;
          continue;
        }
        if (pending.kind === 'cron_image' && mode === 'interrupted_send' && !simulatedCrash
          && (await repository.getDeliverySnapshot(pending.runId, 'cron_terminal'))?.status === 'sent') {
          assert.equal(await repository.markDeliveryStarted(pending, clock), 'committed');
          simulatedCrash = true;
          repository.close();
          repository = await SqliteDurableRunRepository.open({ databasePath });
          continue;
        }
        const outcome = pending.recoveredFromExpiredLease ? await delivery.recoverInterruptedDelivery!(pending)
          : await delivery.deliver(pending, {
            markExternalSendStarted: async () => {
              if (pending.kind === 'cron_image') imageSendStarted = true;
              return (await repository.markDeliveryStarted(pending, clock)) === 'committed';
            },
          });
        outcomes.set(pending.kind, outcome);
        assert.equal(await repository.commitDelivery(pending, outcome, clock), 'committed');
      }
      assert.match(sent[0]?.text ?? '', /Text report/);
      assert.equal(sent[0]?.chat_id, job.targetChatId);
      const inspect = new DatabaseSync(databasePath, { readOnly: true });
      try {
        assert.equal(inspect.prepare('SELECT count(*) AS rows FROM durable_outbox_attachments').get()?.rows, 0);
      } finally { inspect.close(); }
      if (invalid) {
        assert.equal(uploadCount, 0);
        assert.equal(sent.length, 1);
        assert.match(sent[0].text, /registration failed/i);
        continue;
      }
      if (mode === 'report_failed' || mode === 'interrupted_send' || mode === 'expired' || mode === 'late_upload') {
        assert.equal(uploadCount, mode === 'late_upload' ? 1 : 0);
        assert.equal(imageSendStarted, false);
        assert.equal(sent.length, 1);
        const expected = {
          report_failed: 'cron_image_report_unconfirmed', interrupted_send: 'cron_delivery_interrupted_unknown',
          expired: 'cron_image_delivery_expired', late_upload: 'cron_image_delivery_expired',
        };
        assert.equal(outcomes.get('cron_image')?.errorCode, expected[mode]);
        continue;
      }
      assert.equal(uploadCount, mode === 'send_retry_exhausted' ? 3 : 1);
      assert.equal(imageSendStarted, mode !== 'upload_failed');
      if (mode !== 'upload_failed') {
        assert.equal(sent[1]?.chat_id, job.targetChatId);
        assert.equal(sent[1]?.reply_to, 'om_report');
        assert.deepEqual(sent[1]?.rawMessage, { msgType: 'image', content: JSON.stringify({ image_key: 'img_chart' }) });
      }
      const outcome = outcomes.get('cron_image');
      assert.equal(outcome?.status, mode === 'success' ? 'sent' : mode === 'no_receipt' ? 'unknown' : 'failed');
      if (mode === 'success') {
        assert.equal(outcome.messageId, 'om_chart');
        assert.equal(transportSends.length, 2);
        assert.equal(transportSends[0].replyTo, undefined);
        assert.equal(transportSends[1].replyTo, 'om_report');
        assert.equal(transportSends[1].replyInThread, true);
      }
      if (mode === 'upload_failed') assert.equal(outcome.errorCode, 'cron_image_upload_failed');
      if (mode === 'send_failed') assert.equal(outcome.errorCode, 'cron_delivery_rejected');
      if (mode === 'send_retry_exhausted') {
        assert.equal(outcome.errorCode, 'cron_image_send_retry_exhausted');
        assert.equal(refundedClaim, true);
      }
    } finally {
      repository.close();
    }
  }
} finally {
  await fs.rm(root, { recursive: true, force: true });
}

console.log('cron image smoke: PASS');
