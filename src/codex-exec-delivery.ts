import path from 'node:path';
import { appConfig } from './config.js';
import type { LarkMessage } from './lark-message.js';
import type { CodexExecRequest, CodexExecRunner } from './codex-exec.js';
import { CodexExecAbortedError, isCodexExecTimeoutError, normalizeCodexExecResult, runCodexExecCommand } from './codex-exec.js';
import {
  buildCodexExecSessionKey,
  FileCodexExecSessionStore,
  type CodexExecSessionStore,
} from './codex-session-store.js';
import { preserveConversationBoundaryFields } from './conversation-boundary.js';
import type { ReplyRequest, ReplySendResult } from './reply-sender.js';
import { larkReplyPresentationGuideline, untrustedDataBlock } from './prompts.js';
import {
  findLarkDeferSentinel,
  type TurnObligationTracker,
} from './turn-obligation.js';
import { splitDocCommentText } from './doc-comment-api.js';
import { isFeishuOpenMessageId, shouldSendFeishuReplyForMessage } from './codex-exec-error.js';
import {
  buildCodexExecProgressPrompt,
  createCodexExecProgressSink,
  type CodexExecProgressLimits,
  type CodexExecProgressEvent,
  type CodexExecProgressPromptInfo,
} from './codex-exec-progress.js';
import {
  formatCodexExecActionResults,
  type CodexExecActionExecutionResult,
  type CodexExecActionDispatcher,
  type CodexExecAction,
} from './codex-exec-actions.js';
import { formatCodexExecRuntimeMetricsFooter } from './codex-exec-metrics.js';
import {
  buildCodexExecActionChannelPrompt,
  createCodexExecActionChannel,
  type CodexExecActionChannelPromptInfo,
} from './codex-exec-action-channel.js';
import { listConfiguredLocalCliToolNames } from './local-cli-tools.js';
import { logSafeError } from './safe-log.js';
import { accessControlStore } from './runtime-access-control.js';
import { sameWorkspaceProject, type WorkspaceProjectBinding } from './domain/workspace.js';
import { MANAGED_DELIVERY_MAX_BYTES, MANAGED_DELIVERY_MAX_FILES, type ManagedArtifactReference, type ManagedRunAllocation } from './domain/managed-workspace.js';
import { managedGitCheckoutSessionScope, protectLegacyGitWorkspace, withManagedWorkspace } from './managed-workspace-exec.js';
import { admitManagedForegroundRun, managedForegroundRunOwner } from './managed-workspace-admission.js';
import { isManagedWorkspaceDependencyError } from './managed-workspace-dependencies.js';
import { resolveManagedGitSelection } from './managed-git-registry.js';
import { ManagedWorkspaceStorageError, validateManagedRunDirectory } from './managed-workspace-storage.js';
import { readManagedArtifact } from './managed-workspace-artifact.js';
import { createCronImageStaging } from './cron-image-staging.js';
import { CRON_IMAGE_MAX_COUNT, type CronImage } from './domain/cron-image.js';
import type { ManagedWorkspaceStore } from './ports/managed-workspace.js';
import { deliverForegroundArtifacts, type ForegroundArtifactDeliveryOptions } from './foreground-artifact-delivery.js';
import type { ForegroundArtifactBatch } from './domain/managed-workspace.js';
import {
  pinWorkspacePath,
  readWorkspaceProjectDirective,
  resolveWorkspaceProject,
  validateWorkspaceProject,
  WorkspaceProjectError,
} from './workspace-projects.js';
import {
  isProfileSessionCompatible,
  profileSessionBinding,
} from './memory/profile-context-policy.js';

export interface CodexExecDeliveryBaseOptions {
  message: LarkMessage;
  displayLabel: string;
  runCodexExec?: CodexExecRunner;
  sessionStore?: CodexExecSessionStore;
  useCodexSessions?: boolean;
  sessionHealth?: CodexExecSessionHealthRecorder;
  sendDocCommentReply?: (request: DocCommentExecReplyRequest) => Promise<{ replyId?: string }>;
  recordAssistantMessage?: (message: { chatId: string; threadId?: string; text: string }) => void;
  turnObligations?: TurnObligationTracker;
  actionDispatcher?: CodexExecActionDispatcher;
  progressBaseDir?: string;
  progressLimits?: Partial<CodexExecProgressLimits>;
  progressVisible?: boolean;
  onProgress?: (event: CodexExecProgressEvent) => void;
  onFinalText?: (text: string) => void;
  onLifecycleGuard?: (reason: string) => void;
  onActionResults?: (results: CodexExecActionExecutionResult[]) => void;
  onManagedArtifact?: (reference: ManagedArtifactReference) => void;
  onCronImage?: (image: CronImage) => void;
  uploadManagedArtifact?: ForegroundArtifactDeliveryOptions['upload'];
  authorizeForegroundArtifactRoute?: ForegroundArtifactDeliveryOptions['allowsRoute'];
  continuationAvailable?: boolean;
  modelOverride?: string;
  actionBaseDir?: string;
  traceLogId?: string;
  traceRunId?: string;
  abortSignal?: AbortSignal;
  actionPolicy?: CodexExecActionPolicy;
  cronWorkspaceProject?: WorkspaceProjectBinding;
  managedWorkspace?: ManagedRunAllocation;
  managedWorkspaceStore?: () => ManagedWorkspaceStore | undefined;
}

export interface CodexExecDeliveryOutput {
  text: string;
  runtimeFooter?: string;
}

export type CodexExecDeliverySink = (output: CodexExecDeliveryOutput) => Promise<void>;

export interface CodexExecActionPolicy {
  blockedActionTypes: readonly CodexExecAction['type'][];
  reason: string;
}

export type CodexExecDeliveryOptions = CodexExecDeliveryBaseOptions & (
  | {
      /** Final-output sink used by transport-free workloads. */
      deliverySink: CodexExecDeliverySink;
      sendReply?: (request: ReplyRequest) => Promise<ReplySendResult>;
    }
  | {
      deliverySink?: undefined;
      sendReply: (request: ReplyRequest) => Promise<ReplySendResult>;
    }
);

export interface CodexExecSessionHealthRecorder {
  recordTurn(input: {
    sessionKey: string;
    chatId: string;
    threadId?: string;
    sessionId?: string | null;
    resumed: boolean;
    promptBytes: number;
    responseBytes: number;
    usage?: import('./codex-exec.js').CodexExecUsage | null;
  }): void;
}

export interface DocCommentExecReplyRequest {
  chat_id: string;
  thread_id: string;
  doc_token: string;
  comment_id: string;
  file_type: string;
  content: string;
}

const VISIBLE_SUCCESS_ACTIONS = new Set<CodexExecActionExecutionResult['action']>([
  'create_job',
  'run_job',
  'list_jobs',
  'get_job',
  'update_job',
  'disable_job',
  'delete_job',
  'upsert_job',
  'get_run_trace',
  'recall_message',
  'run_local_cli_tool',
]);

const SUPPRESS_EMPTY_SUCCESS_ACTIONS = new Set<CodexExecActionExecutionResult['action']>([
  'send_message',
]);

function shouldShowActionSummary(results: CodexExecActionExecutionResult[]): boolean {
  return results.some((result) => !result.ok || VISIBLE_SUCCESS_ACTIONS.has(result.action));
}

function shouldSuppressEmptyActionReply(results: CodexExecActionExecutionResult[]): boolean {
  return results.length > 0 && results.every((result) => result.ok && SUPPRESS_EMPTY_SUCCESS_ACTIONS.has(result.action));
}

function resolveProgressLimits(overrides: Partial<CodexExecProgressLimits> = {}): CodexExecProgressLimits {
  return {
    enabled: overrides.enabled ?? appConfig.codexExecProgressEnabled,
    maxMessages: overrides.maxMessages ?? appConfig.codexExecProgressMaxMessages,
    maxChars: overrides.maxChars ?? appConfig.codexExecProgressMaxChars,
    minIntervalMs: overrides.minIntervalMs ?? appConfig.codexExecProgressMinIntervalMs,
    pollIntervalMs: overrides.pollIntervalMs ?? appConfig.codexExecProgressPollIntervalMs,
  };
}

async function enrichCodexExecActionPromptInfo(
  info: CodexExecActionChannelPromptInfo | null,
  message: LarkMessage,
  continuationAvailable: boolean,
  continuationPermitted: boolean,
  blockedActionTypes: readonly CodexExecAction['type'][] = [],
  managedArtifactRegistration = false,
  cronImageRegistration = false,
): Promise<CodexExecActionChannelPromptInfo | null> {
  if (!info?.enabled) return info;
  const baseInfo = {
    ...info,
    ...(appConfig.codexExecToolTraceEnabled ? { traceQueryEnabled: true } : {}),
    continuationEnabled:
      appConfig.continuationEnabled
      && continuationAvailable
      && continuationPermitted
      && message.messageType !== 'reaction'
      && ['p2p', 'group', 'doc_comment'].includes(message.chatType),
    continuationWorkingRoot: appConfig.continuationWorkingRoot,
    continuationTrustedPersonalWorkspaceEligible:
      message.senderId === appConfig.ownerOpenId
      || accessControlStore.isAllowedUserId(message.senderId),
    ...(blockedActionTypes.length > 0 ? { blockedActionTypes } : {}),
    managedArtifactRegistration,
    cronImageRegistration,
  };
  if (blockedActionTypes.includes('run_local_cli_tool')) return baseInfo;
  const exposeForegroundHostTools = appConfig.codexExecSandbox !== 'danger-full-access';
  if (!exposeForegroundHostTools && !baseInfo.continuationEnabled) return baseInfo;

  try {
    const localCliToolNames = await listConfiguredLocalCliToolNames();
    if (localCliToolNames.length === 0) return baseInfo;
    return {
      ...baseInfo,
      ...(exposeForegroundHostTools ? { localCliToolNames } : {}),
      ...(baseInfo.continuationEnabled ? { continuationHostToolNames: localCliToolNames } : {}),
    };
  } catch (err) {
    logSafeError('[codex-exec-actions] local CLI host bridge config unavailable:', err);
    return baseInfo;
  }
}

interface LifecycleGuardResult {
  blocked: boolean;
  text: string;
  reason?: string;
}

const LIFECYCLE_PROMISE_PATTERNS: Array<{ reason: string; pattern: RegExp }> = [
  {
    reason: 'english-create-or-file-promise',
    pattern: /\b(?:i\s*(?:am|'m)\s+|(?:i\s+will|i'll)\s+)(?:create|creating|open|opening|file|filing|submit|submitting|post|posting|add|adding)\b.{0,80}\b(?:issue|ticket|pull request|pr|comment|link|url)\b/i,
  },
  {
    reason: 'english-reply-after-action-promise',
    pattern: /\b(?:after|once)\s+(?:i\s+)?(?:create|created|open|opened|file|filed|submit|submitted|post|posted|add|added).{0,100}\b(?:reply|post|send|share|paste).{0,60}\b(?:link|url|it)\b/i,
  },
  {
    reason: 'english-followup-link-promise',
    pattern: /\b(?:i\s+will|i'll)\s+(?:reply|post|send|share|paste|follow\s+up).{0,80}\b(?:link|url|when\s+(?:it'?s|it\s+is)\s+(?:done|created|ready))\b/i,
  },
  {
    reason: 'chinese-create-promise',
    pattern: /(?:(?:我(?:这边)?|这边)(?:会|将|来|现在|正在|马上|稍后|后续|一会儿)|(?:^|[。！？.!?]\s*)(?:现在|正在|马上|稍后|一会儿)).{0,24}(?:补提|创建|新建|提交|发起|开|提).{0,24}(?:issue|议题|工单|pr|pull request|链接|评论|comment)/i,
  },
  {
    reason: 'chinese-reply-after-action-promise',
    pattern: /(?:(?:我(?:这边)?|这边).{0,20}(?:提好|创建好|建好|提交后|创建后|补提后)|(?:提好|创建好|建好|提交后|创建后|补提后).{0,16}(?:我(?:这边)?|这边)(?:会|将)?).{0,24}(?:回贴|贴|回复|发|同步).{0,24}(?:链接|url)?/i,
  },
  {
    reason: 'chinese-async-followup-promise',
    pattern: /(?:我(?:这边)?|这边)(?:会|将|再|稍后|后续|一会儿).{0,20}(?:继续|处理|回贴|回复|同步|通知)/i,
  },
];

const EXPLICIT_CONTINUATION_INTENT_PATTERNS = [
  /\b(?:run|continue|finish|handle|process|do|move)\b.{0,40}\bin the background\b/i,
  /\b(?:create|start|make)\b.{0,20}\bbackground task\b/i,
  /\b(?:run|continue|finish|handle|process|do)\b.{0,30}\b(?:asynchronously|async)\b/i,
  /\b(?:keep monitoring|continue monitoring|notify me when|let me know when)\b/i,
  /\b(?:when|once)\b.{0,60}\b(?:finished|complete|completed|done|available|ready)\b.{0,40}\b(?:notify|tell|message|reply|update)\b/i,
  /(?:把|将|让|请).{0,36}(?:放到|转到|改成|使用|用|在)?(?:后台|异步)(?:执行|处理|运行|继续(?:处理|执行|运行)?|完成|重跑|跑)/i,
  /(?:在后台|异步).{0,16}(?:执行|处理|运行|继续(?:处理|执行|运行)?|完成|重跑|跑)(?:一下|这个|该|当前|任务|工作|报告|分析|扫描|检查|修复|吧|，|。|$)/i,
  /(?:后台|异步)(?:执行|处理|运行|继续(?:处理|执行|运行)?|完成|重跑|跑)(?:一下|这个|该|当前|任务|工作|报告|分析|扫描|检查|修复|吧|，|。|$)/i,
  /持续(?:监控|跟踪|观察|检查)/,
  /(?:完成|处理好|跑完|有结果|结果出来|数据出来)后.{0,16}(?:通知|告诉|回复|同步)(?:我|一下|，|。|$)/,
  /(?:稍后|一会儿).{0,12}(?:继续|处理|运行|重跑)/,
];

const SAFE_NON_EXECUTION_PATTERNS = [
  /\b(?:cannot|can't|unable to|not configured|not enabled|did not|do not|won't|will not|no automatic|not automatically).{0,120}\b(?:create|file|open|post|continue|follow up|issue|action|background)\b/i,
  /(?:不能|无法|不会|未|没有).{0,40}(?:自动|后台|继续|创建|补提|执行|发起|回贴)/,
];

function resolveTraceLogId(message: LarkMessage, explicit?: string): string {
  if (explicit?.trim()) return explicit;
  if (message.chatType === 'cronjob') {
    const parsedThread = message.threadId?.match(/^job-(.+)-[a-f0-9]{12}-\d{10,}$/);
    if (parsedThread?.[1]) return parsedThread[1];
  }
  return message.messageId;
}

function normalizeLifecycleGuardText(text: string): string {
  let inFence = false;
  const prose = text.split(/\r?\n/).filter((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return false;
    }
    if (inFence || /^\s*>/.test(line)) return false;
    return true;
  }).join(' ');
  return prose.normalize('NFKC').replace(/\s+/g, ' ').trim();
}

export function shouldExposeContinuationForMessage(message: LarkMessage, requestText?: string): boolean {
  if (message.quotedCronJobId) return false;
  if (message.messageType === 'reaction' || message.chatType === 'cronjob') return false;
  if (!['p2p', 'group', 'doc_comment'].includes(message.chatType)) return false;
  const userText = (requestText ?? message.currentUserText ?? message.text).normalize('NFKC');
  return EXPLICIT_CONTINUATION_INTENT_PATTERNS.some((pattern) => pattern.test(userText));
}

function isSafeNonExecutionReply(text: string): boolean {
  return SAFE_NON_EXECUTION_PATTERNS.some((pattern) => pattern.test(text));
}

function buildLifecycleGuardReply(): string {
  return 'This run could not establish a follow-up task, so no background work will continue. Please retry or use a supported scheduled task.';
}

export function guardCodexExecLifecycleReply(
  text: string,
  opts: { continuationCreated: boolean },
): LifecycleGuardResult {
  if (opts.continuationCreated) return { blocked: false, text };

  const normalized = normalizeLifecycleGuardText(text);
  if (!normalized || isSafeNonExecutionReply(normalized)) {
    return { blocked: false, text };
  }

  const match = LIFECYCLE_PROMISE_PATTERNS.find(({ pattern }) => pattern.test(normalized));
  if (!match) return { blocked: false, text };

  return {
    blocked: true,
    reason: match.reason,
    text: buildLifecycleGuardReply(),
  };
}

export function buildCodexExecPrompt(
  message: LarkMessage,
  displayLabel: string,
  progressInfo: CodexExecProgressPromptInfo | null = null,
  actionInfo: CodexExecActionChannelPromptInfo | null = null,
): string {
  const isDocComment = message.chatType === 'doc_comment';
  const isReaction = message.messageType === 'reaction' && !!message.reaction;
  const blockedActions = new Set(actionInfo?.blockedActionTypes ?? []);
  const cronMutationAvailable = [
    'create_job',
    'run_job',
    'update_job',
    'disable_job',
    'delete_job',
    'upsert_job',
  ].some((type) => !blockedActions.has(type as CodexExecAction['type']));
  const backgroundCreationAvailable = [
    'create_continuation_job',
    'create_job',
    'upsert_job',
  ].some((type) => !blockedActions.has(type as CodexExecAction['type']));
  const metaLines = [
    `message_id: ${message.messageId}`,
    `chat_id: ${message.chatId}`,
    `chat_type: ${message.chatType}`,
    `message_type: ${message.messageType}`,
    `user_id: ${message.senderId}`,
    ...(message.threadId ? [`thread_id: ${message.threadId}`] : []),
    ...(message.rootMessageId ? [`root_message_id: ${message.rootMessageId}`] : []),
    ...(message.quotedCronJobId ? [`quoted_cronjob_id: ${message.quotedCronJobId}`] : []),
    ...(message.docComment
      ? [
          `doc_token: ${message.docComment.fileToken}`,
          `comment_id: ${message.docComment.commentId}`,
          `file_type: ${message.docComment.fileType}`,
        ]
      : []),
    ...(message.reaction
      ? [
          `reaction_emoji: ${message.reaction.emojiType}`,
          `reaction_operator_id: ${message.reaction.operatorId}`,
          `reaction_target_message_id: ${message.reaction.targetMessageId}`,
          `reaction_source: ${message.reaction.source}`,
        ]
      : []),
    ...(message.botMentioned ? ['bot_mentioned: true'] : []),
    ...(message.unmentionedGroupTrigger ? ['unmentioned_group_trigger: true'] : []),
  ];
  const displayBlocks = [
    untrustedDataBlock('codex-exec-display-label', displayLabel),
    ...(message.chatName ? [untrustedDataBlock('codex-exec-chat-name', message.chatName)] : []),
    ...(message.parentContent
      ? [untrustedDataBlock('codex-exec-parent-message', message.parentContent)]
      : []),
    ...(message.attachments?.length
      ? [untrustedDataBlock('codex-exec-attachments', JSON.stringify(message.attachments))]
      : []),
  ];
  const unmentionedGroupPrompt = message.unmentionedGroupTrigger
    ? [
        'This group message entered through an explicit trusted-group no-mention allowlist. Reply only when the message is clearly a question, command, or relevant thread continuation for Codex; otherwise return [LARK_NO_REPLY]. Ask for confirmation before sensitive or high-risk operations when intent is ambiguous.',
      ]
    : [];
  const quotedCronjobPrompt = message.quotedCronJobId
    ? [
        `The quoted bot report is a trusted source mapping to persisted cronjob job_id=${message.quotedCronJobId}. For requests about this task, use this exact job_id rather than a name or another job.`,
        ...(!blockedActions.has('get_job')
          ? [`To view it, request {"type":"get_job","job_id":"${message.quotedCronJobId}"}.`]
          : []),
        ...(!blockedActions.has('disable_job')
          ? [`To pause it, request {"type":"disable_job","job_id":"${message.quotedCronJobId}"}.`]
          : []),
        ...(!blockedActions.has('update_job')
          ? [`To modify its schedule or definition, request {"type":"update_job","job_id":"${message.quotedCronJobId}",...}.`]
          : []),
        ...(!blockedActions.has('run_job')
          ? [`To rerun it, request {"type":"run_job","job_id":"${message.quotedCronJobId}"}. Reuse the persisted definition; do not create a continuation or reconstruct its prompt.`]
          : []),
      ]
    : [];

  return [
    isDocComment
      ? 'Reply to this Feishu/Lark document comment.'
      : isReaction
        ? 'Handle this Feishu/Lark emoji reaction on a previous bot reply.'
        : 'Reply to this Feishu/Lark message.',
    isDocComment
      ? 'Return only the plain text that should be posted as a Feishu document-comment reply. Do not include tool-call instructions, transport metadata, or commentary about this wrapper.'
      : isReaction
        ? 'Treat the emoji as normal user input carried by the reacted bot reply. Interpret the emoji together with the target message content and prior session context, then decide whether to continue, retry an action, ask for clarification, send a visible reply, or return [LARK_NO_REPLY]. Do not classify DONE, OK, THUMBSUP, or similar emojis as passive by emoji type alone.'
        : 'Return only the message text that should be sent back to Feishu. Do not include tool-call instructions, transport metadata, or commentary about this wrapper.',
    larkReplyPresentationGuideline,
    'This turn may be running inside a resumed Codex exec session for the same Feishu chat/thread. Use prior session context when available.',
    'For heavy multi-step tasks, use subagents where available so the resumed main session stays smaller.',
    ...unmentionedGroupPrompt,
    ...quotedCronjobPrompt,
    'If the user asks for a supported built-in Lark action, request it through the structured Lark action mechanism instead of saying the MCP tool is unavailable.',
    ...(backgroundCreationAvailable
      ? ['This exec turn has no implicit background continuation after the visible reply is posted. Do not promise to create, file, post, reply with a link, or continue later unless this turn successfully creates an explicit continuation or cronjob. Other structured actions and [LARK_DEFER]/[LARK_NO_REPLY] do not establish background work.']
      : ['This generation-only turn cannot create background work. Return the complete result in final stdout and do not promise to create, file, post, reply with a link, or continue later.']),
    ...buildCodexExecActionChannelPrompt(actionInfo),
    ...(cronMutationAvailable
      ? [
          'For cronjob schedule fields, use only supported recurring formats: "daily at 09:00", "weekdays at 09:00", "weekly on mon at 09:00", "every 5m", "every 2h", or a 5-field cron expression such as "0 9 * * *". Do not use one-off or natural-language aliases such as "once", "now", "later", "tomorrow at 09:00", or "YYYY-MM-DD HH:mm". Use timezone for an IANA timezone such as "Asia/Shanghai", "Asia/Tokyo", or "UTC"; if omitted, the plugin stores the current LARK_CRON_TIMEZONE default into the job file.',
          'For existing cronjobs, prefer the stable job_id returned by create_job/list_jobs; use name only when it is unique. If create_job reports that a job already exists, use list_jobs plus update_job, disable_job, delete_job, or upsert_job instead of retrying create_job with the same name.',
        ]
      : []),
    ...(actionInfo?.blockedActionTypes?.includes('send_message')
      ? [actionInfo.cronImageRegistration
        ? 'This is a generation-only turn. Return the text report in final stdout and register requested images separately; direct send_message is unavailable.'
        : 'This is a generation-only turn. Return the text report in final stdout; no image delivery action or direct send_message is available.']
      : ['Use send_message when the user asks Codex to send back an image, file, or ordered text+image rich message through Feishu. For a single image/file, use message.kind=image|file with source=local_path, source=current_message:first_image, or source=quoted_message:first_image. File messages only support local_path. For mixed text and images, use message.kind=rich with ordered parts; the parent bridge prefers one Feishu post and falls back to split messages while preserving order and thread context. Do not use send_message for document comments, audio, video, or interactive cards yet.']),
    'Do not put chat_id, thread_id, open_id, created_by, or caller in the action request; the parent Lark bridge derives identity from the current Feishu event.',
    'For ordinary replies, do not write an action request.',
    'If this turn intentionally should not send a Feishu reply, put [LARK_DEFER] or [LARK_NO_REPLY] on its own line outside code fences, optionally followed by a short reason.',
    ...buildCodexExecProgressPrompt(progressInfo),
    '',
    '[Feishu metadata]',
    metaLines.join('\n'),
    '',
    '[Feishu display data]',
    displayBlocks.join('\n\n'),
    '',
    '[Message text]',
    untrustedDataBlock('codex-exec-message-text', message.text),
  ].join('\n');
}

function collectImagePaths(message: LarkMessage): string[] {
  const paths = new Set<string>();
  if (message.imagePath) paths.add(message.imagePath);
  for (const imagePath of message.imagePaths ?? []) paths.add(imagePath);
  return [...paths];
}

const defaultSessionStore = new FileCodexExecSessionStore(appConfig.codexExecSessionsDir);
const activeCodexExecSessionKeys = new Set<string>();

export function getActiveCodexExecSessionKeys(): ReadonlySet<string> {
  return new Set(activeCodexExecSessionKeys);
}

export async function deliverMessageViaCodexExec(
  opts: CodexExecDeliveryOptions,
): Promise<void> {
  const { message, displayLabel, turnObligations } = opts;
  if (!opts.deliverySink && !opts.sendReply && message.chatType !== 'doc_comment') {
    throw new Error('Codex exec delivery requires sendReply or deliverySink.');
  }
  const runCodexExec = opts.runCodexExec ?? runCodexExecCommand;
  const useCodexSessions = opts.useCodexSessions ?? appConfig.codexExecUseSessions;
  const sessionStore = opts.sessionStore ?? defaultSessionStore;
  const sessionKey = buildCodexExecSessionKey(message.chatId, message.threadId);
  const storedSession = useCodexSessions ? await sessionStore.get(sessionKey) : null;
  const requiredProfileSession = profileSessionBinding(message);
  const compatibleSession = isProfileSessionCompatible(message, storedSession)
    ? storedSession
    : null;
  const workspaceOptions = {
    authorizedRoot: appConfig.codexExecCwd,
    registryPath: appConfig.workspaceProjectsConfigPath,
  };
  const foreground = message.chatType === 'p2p' || message.chatType === 'group' || message.chatType === 'doc_comment';
  const workspaceOwner = foreground && opts.managedWorkspaceStore ? managedForegroundRunOwner(message, sessionKey) : undefined;
  const managedStore = workspaceOwner || opts.managedWorkspace ? opts.managedWorkspaceStore?.() : undefined;
  const priorManaged = workspaceOwner ? managedStore?.get(workspaceOwner) : undefined;
  const priorUnmanaged = workspaceOwner ? managedStore?.getUnmanagedForeground(workspaceOwner.runId) : undefined;
  if (priorUnmanaged && (priorManaged || priorUnmanaged.sessionKey !== sessionKey)) {
    throw new ManagedWorkspaceStorageError('invalid_binding');
  }
  const artifactIO = !opts.deliverySink && opts.uploadManagedArtifact
    && (message.chatType === 'p2p' || message.chatType === 'group') && message.messageType !== 'reaction'
    && isFeishuOpenMessageId(message.messageId) && shouldSendFeishuReplyForMessage(message)
    ? { sendReply: opts.sendReply, upload: opts.uploadManagedArtifact, abortSignal: opts.abortSignal,
      allowsRoute: opts.authorizeForegroundArtifactRoute }
    : undefined;
  if (priorManaged && managedStore && workspaceOwner && artifactIO) {
    const batch = managedStore.getForegroundArtifacts(workspaceOwner.runId);
    if (batch) {
      const confirmed = await deliverForegroundArtifacts(managedStore, priorManaged.allocation, batch,
        workspaceOptions.authorizedRoot, artifactIO);
      if (confirmed) turnObligations?.markSatisfied(message.messageId, 'reply');
      else turnObligations?.markDeferred(message.messageId, 'exec_assistant_text', 'LARK_DEFER', 'Managed delivery not confirmed.');
      return;
    }
  }
  const directive = foreground && message.messageType !== 'reaction'
    ? readWorkspaceProjectDirective(message.chatType === 'doc_comment' ? message.currentUserText : message.workspaceDirectiveText)
    : undefined;
  const selector = directive?.selector;
  const savedWorkspace = storedSession?.workspaceProjectSenderId === message.senderId
    ? storedSession.workspaceProject
    : undefined;
  const legacySession = compatibleSession?.sessionId && compatibleSession.workspaceProject === undefined;
  let workspace: WorkspaceProjectBinding | undefined;
  if (priorUnmanaged) {
    if ('project' in priorUnmanaged) {
      workspace = await validateWorkspaceProject(workspaceOptions.authorizedRoot, priorUnmanaged.project);
    } else if (priorUnmanaged.fallbackCwd !== path.resolve(workspaceOptions.authorizedRoot)) {
      throw new ManagedWorkspaceStorageError('invalid_binding');
    }
  } else if (priorManaged) {
    const previousProject = priorManaged.allocation.project;
    if (previousProject) workspace = await validateWorkspaceProject(workspaceOptions.authorizedRoot, previousProject);
  } else if (foreground && (selector !== undefined || savedWorkspace !== undefined || !legacySession)) {
    workspace = await resolveWorkspaceProject({ ...workspaceOptions, selector, persisted: savedWorkspace });
  } else if (message.chatType === 'cronjob' && opts.cronWorkspaceProject !== undefined) {
    workspace = await resolveWorkspaceProject({ ...workspaceOptions, persisted: opts.cronWorkspaceProject });
  }
  const managed = priorUnmanaged ? undefined : workspaceOwner ? await admitManagedForegroundRun({
    owner: workspaceOwner, sessionKey, store: managedStore, recorded: priorManaged,
    configPath: appConfig.managedWorkspaceConfigPath, authorizedRoot: workspaceOptions.authorizedRoot, project: workspace,
    sourceRegistryPath: workspaceOptions.registryPath,
    sandbox: appConfig.codexExecSandbox,
    codexCommand: appConfig.codexExecCommand,
  }) : opts.managedWorkspace;
  if (managed && !sameWorkspaceProject(managed.project, workspace)) {
    throw new ManagedWorkspaceStorageError('invalid_binding');
  }
  if (!managed) await resolveManagedGitSelection({ configPath: appConfig.managedWorkspaceConfigPath,
    authorizedRoots: [workspaceOptions.authorizedRoot], project: workspace, preserveOptOut: true,
    ...(appConfig.codexExecSandbox !== 'read-only' ? { fallbackDirectory: path.resolve(workspaceOptions.authorizedRoot) } : {}),
  });
  const foregroundArtifacts: ManagedArtifactReference[] = [];
  const onManagedArtifact = managedStore && artifactIO
    ? (reference: ManagedArtifactReference) => { foregroundArtifacts.push(reference); }
    : opts.onManagedArtifact;
  const launchWorkspace = workspace ?? (managed ? await validateWorkspaceProject(
    workspaceOptions.authorizedRoot, managed.fallbackWorkspace,
  ) : undefined);
  const gitCheckoutScope = managedGitCheckoutSessionScope(managed);
  const existingSession = compatibleSession?.managedGitCheckoutScope === gitCheckoutScope
    && sameWorkspaceProject(compatibleSession?.workspaceProject, workspace)
    && (workspace === undefined || compatibleSession?.workspaceProjectSenderId === message.senderId)
    ? compatibleSession
    : null;
  const sessionModel = useCodexSessions && storedSession?.model ? storedSession.model : null;
  const progressLimits = resolveProgressLimits(opts.progressLimits);
  const progressBaseDir = path.resolve(opts.progressBaseDir ?? appConfig.codexExecCwd);
  const actionBaseDir = path.resolve(opts.actionBaseDir ?? appConfig.codexExecCwd);
  const actionChannel = await createCodexExecActionChannel({
    baseDir: actionBaseDir,
    caller: message.senderId,
    messageId: message.messageId,
    chatId: message.chatId,
    ...(message.threadId ? { threadId: message.threadId } : {}),
  });
  if (!actionChannel) {
    throw new Error('Codex exec action side channel setup failed.');
  }
  const cronImages = message.chatType === 'cronjob' && opts.onCronImage && appConfig.codexExecSandbox !== 'read-only'
    ? await createCronImageStaging(path.dirname(actionChannel.filePath), workspaceOptions.authorizedRoot).catch(async () => {
      await actionChannel.cleanup();
      throw new Error('Cron image staging setup failed.');
    })
    : undefined;
  const continuationPermitted = shouldExposeContinuationForMessage(message, directive?.requestText);
  const progressSink = await createCodexExecProgressSink({
    baseDir: progressBaseDir,
    limits: {
      ...progressLimits,
      enabled:
        progressLimits.enabled &&
        (
          !!opts.onProgress
          || shouldSendFeishuReplyForMessage(message)
          || (message.chatType === 'doc_comment' && !!message.docComment)
        ),
    },
    caller: message.senderId,
    messageId: message.messageId,
    chatId: message.chatId,
    ...(message.threadId ? { threadId: message.threadId } : {}),
    ...(opts.progressVisible === false
      ? {}
      : { send: (content: string) => sendCodexExecProgressMessage(opts, message, content) }),
    ...(opts.onProgress ? { onProgress: opts.onProgress } : {}),
  });
  const request: CodexExecRequest = {
    prompt: buildCodexExecPrompt(
      message,
      displayLabel,
      progressSink?.promptInfo ?? null,
      await enrichCodexExecActionPromptInfo(
        actionChannel?.promptInfo ?? null,
        message,
        opts.continuationAvailable ?? true,
        continuationPermitted,
        managed?.git ? [...(opts.actionPolicy?.blockedActionTypes ?? []), 'run_local_cli_tool'] : opts.actionPolicy?.blockedActionTypes,
        Boolean(managed && onManagedArtifact),
        Boolean(cronImages),
      ),
    ),
    imagePaths: collectImagePaths(message),
    command: appConfig.codexExecCommand,
    cwd: launchWorkspace?.directory ?? appConfig.codexExecCwd,
    timeoutMs: appConfig.codexExecTimeoutMs,
    sandbox: appConfig.codexExecSandbox,
    model: sessionModel ?? opts.modelOverride ?? appConfig.codexExecModel,
    profile: appConfig.codexExecProfile,
    ignoreUserConfig: appConfig.codexExecIgnoreUserConfig,
    skipGitRepoCheck: true,
    resumeSessionId: existingSession?.sessionId || null,
    traceLogId: resolveTraceLogId(message, opts.traceLogId),
    traceRunId: opts.traceRunId,
    abortSignal: opts.abortSignal,
    ...(progressSink || actionChannel
      ? {
          extraEnv: {
            ...(progressSink?.extraEnv ?? {}),
            ...(actionChannel?.extraEnv ?? {}),
            ...(cronImages ? { LARK_CRON_IMAGE_DIR: cronImages.directory } : {}),
          },
          ...(progressSink
            ? {
                progress: {
                  filePath: progressSink.filePath,
                  token: progressSink.token,
                },
              }
            : {}),
          ...(actionChannel
            ? {
                actions: {
                  filePath: actionChannel.filePath,
                  token: actionChannel.token,
                },
              }
            : {}),
        }
      : {}),
  };

  let result;
  let usedResumeSessionId = request.resumeSessionId;
  const runInWorkspace: CodexExecRunner = async (runRequest) => {
    if (!launchWorkspace) return runCodexExec(await protectLegacyGitWorkspace(runRequest, appConfig.managedWorkspaceConfigPath));
    const { authorizedRoot } = workspaceOptions;
    const sideChannelFiles = [actionChannel.filePath, ...(progressSink ? [progressSink.filePath] : [])];
    // A narrower CWD still needs its one-turn IPC directories, not the entire old working root.
    const sideChannelBindings = runRequest.sandbox === 'workspace-write'
      ? await Promise.all(sideChannelFiles.map((file) => pinWorkspacePath(authorizedRoot, path.dirname(file))))
      : [];
    if (managed) {
      await Promise.all([
        validateManagedRunDirectory(managed, 'scratch', [authorizedRoot]),
        validateManagedRunDirectory(managed, 'artifacts', [authorizedRoot]),
      ]);
    }
    await validateWorkspaceProject(authorizedRoot, launchWorkspace);
    const guardedRequest: CodexExecRequest = {
      ...runRequest,
      workspaceDirectory: {
        ...(managed ? { requireProtectedAncestry: true } : {}),
        binding: launchWorkspace, authorizedRoots: [authorizedRoot], auxiliaryBindings: [
          ...sideChannelBindings,
          ...(managed ? [managed.roots.scratch, managed.roots.artifacts, managed.scratch, managed.artifacts] : []),
        ],
      },
      ...(sideChannelBindings.length ? { additionalWritableDirs: sideChannelBindings.map((binding) => binding.directory) } : {}),
    };
    return runCodexExec(managed ? await withManagedWorkspace(guardedRequest, managed, {
      configPath: appConfig.managedWorkspaceConfigPath, sourceRegistryPath: workspaceOptions.registryPath,
    }, managedStore) : await protectLegacyGitWorkspace(guardedRequest, appConfig.managedWorkspaceConfigPath));
  };
  if (useCodexSessions) activeCodexExecSessionKeys.add(sessionKey);
  try {
    progressSink?.start();
    result = normalizeCodexExecResult(await runInWorkspace(request));
  } catch (err) {
    if (!request.resumeSessionId || opts.abortSignal?.aborted || err instanceof CodexExecAbortedError
      || isCodexExecTimeoutError(err) || err instanceof WorkspaceProjectError
      || err instanceof ManagedWorkspaceStorageError || isManagedWorkspaceDependencyError(err)) {
      await actionChannel.cleanup();
      throw err;
    }
    console.error(
      `[codex-exec] Failed to resume session ${request.resumeSessionId} for ${sessionKey}; starting a new session: ${
        (err as Error).message
      }`,
    );
    await actionChannel?.reset();
    try {
      result = normalizeCodexExecResult(
        await runInWorkspace({ ...request, resumeSessionId: null }),
      );
    } catch (retryErr) {
      await actionChannel.cleanup();
      throw retryErr;
    }
    usedResumeSessionId = null;
  } finally {
    await progressSink?.stop();
    if (useCodexSessions) activeCodexExecSessionKeys.delete(sessionKey);
  }

  if (useCodexSessions && result.sessionId) {
    await sessionStore.set({
      key: sessionKey,
      sessionId: result.sessionId,
      chatId: message.chatId,
      ...(message.threadId ? { threadId: message.threadId } : {}),
      updatedAt: new Date().toISOString(),
      ...preserveConversationBoundaryFields(compatibleSession),
      ...(sessionModel ? { model: sessionModel } : {}),
      ...(requiredProfileSession ?? {}),
      ...(workspace ? { workspaceProject: workspace, workspaceProjectSenderId: message.senderId } : {}),
      ...(gitCheckoutScope ? { managedGitCheckoutScope: gitCheckoutScope } : {}),
    });
  }

  let actionResults: CodexExecActionExecutionResult[] = [];
  try {
    const { actions } = await actionChannel.read();
    if (actions.length > 0) actionResults = await dispatchCodexExecActions({
      opts,
      message,
      actions,
      parentSessionId: result.sessionId ?? usedResumeSessionId ?? null,
      workspaceProject: workspace,
      explicitWorkspaceProject: selector !== undefined,
      model: sessionModel ?? opts.modelOverride ?? appConfig.codexExecModel,
      continuationPermitted,
      managed,
      onManagedArtifact,
      cronImages,
    });
  } catch (err) {
    (err as { stdoutTail?: string }).stdoutTail ??= result.text;
    throw err;
  } finally {
    await actionChannel.cleanup();
  }

  let text = result.text.trim();
  let suppressVisibleReply = false;
  let continuationCreated = false;
  let continuationFailure: CodexExecActionExecutionResult | undefined;
  if (actionResults.length > 0) {
    opts.onActionResults?.(actionResults);
    const continuation = actionResults.find(
      (actionResult) =>
        actionResult.ok
        && actionResult.action === 'create_continuation_job'
        && actionResult.continuation,
    );
    continuationFailure = actionResults.find(
      (actionResult) => !actionResult.ok && actionResult.action === 'create_continuation_job',
    );
    if (continuation?.continuation) {
      continuationCreated = true;
      suppressVisibleReply = false;
      text = `Background task created: ${continuation.continuation.title}\nJob ID: ${continuation.continuation.jobId}`;
    } else {
      const actionSummary = formatCodexExecActionResults(actionResults);
      if (!text) {
        if (shouldSuppressEmptyActionReply(actionResults)) {
          suppressVisibleReply = true;
        } else {
          text = actionSummary;
        }
      } else if (shouldShowActionSummary(actionResults)) {
        text = `${text}\n\n[Action results]\n${actionSummary}`;
      }
    }
  } else {
    opts.onActionResults?.([]);
  }
  if (!text) {
    text = 'Codex exec returned an empty response.';
  }
  const deferSentinel = findLarkDeferSentinel(text);
  const lifecycleGuard = deferSentinel
    ? { blocked: false, text }
    : guardCodexExecLifecycleReply(text, { continuationCreated });
  if (lifecycleGuard.blocked) {
    console.error(
      `[codex-exec] Blocked follow-up promise for message ${message.messageId}: ${lifecycleGuard.reason}`,
    );
    opts.onLifecycleGuard?.(lifecycleGuard.reason ?? 'unknown-lifecycle-guard');
    text = lifecycleGuard.text;
    if (continuationFailure) {
      text = `${text}\n\n${continuationFailure.message}`;
    }
  }
  opts.sessionHealth?.recordTurn({
    sessionKey,
    chatId: message.chatId,
    ...(message.threadId ? { threadId: message.threadId } : {}),
    sessionId: result.sessionId ?? usedResumeSessionId ?? null,
    resumed: !!usedResumeSessionId,
    promptBytes: Buffer.byteLength(request.prompt, 'utf8'),
    responseBytes: Buffer.byteLength(result.text, 'utf8'),
    usage: result.usage ?? null,
  });
  opts.onFinalText?.(text);
  if (suppressVisibleReply) {
    return;
  }
  if (deferSentinel) {
    turnObligations?.markDeferred(
      message.messageId,
      'exec_assistant_text',
      deferSentinel.marker,
      deferSentinel.reason,
    );
    return;
  }

  const runtimeFooter = appConfig.cardFooterMetricsEnabled
    ? formatCodexExecRuntimeMetricsFooter(
        result.runtimeMetrics ?? null,
        appConfig.cardFooterMetricsTokenUsageThreshold,
      )
    : undefined;
  if (opts.deliverySink) {
    await opts.deliverySink({ text, ...(runtimeFooter ? { runtimeFooter } : {}) });
    return;
  }

  if (message.chatType === 'doc_comment') {
    if (!message.docComment) {
      throw new Error('doc_comment exec delivery requires docComment metadata');
    }
    if (!opts.sendDocCommentReply) {
      throw new Error('doc_comment exec delivery requires sendDocCommentReply');
    }
    for (const chunk of splitDocCommentText(text)) {
      await opts.sendDocCommentReply({
        chat_id: message.chatId,
        thread_id: message.threadId ?? message.docComment.commentId,
        doc_token: message.docComment.fileToken,
        comment_id: message.docComment.commentId,
        file_type: message.docComment.fileType,
        content: chunk,
      });
    }
    opts.recordAssistantMessage?.({
      chatId: message.chatId,
      threadId: message.threadId,
      text,
    });
    return;
  }

  if (!shouldSendFeishuReplyForMessage(message)) {
    console.error(
      `[codex-exec] Suppressed Feishu reply for non-user-visible or synthetic message ${message.messageId} (${message.chatType})`,
    );
    return;
  }

  if (managed && managedStore && artifactIO && foregroundArtifacts.length) {
    const batch: ForegroundArtifactBatch = {
      version: 2, chatId: message.chatId, sourceMessageId: message.messageId, sessionKey,
      actorId: message.senderId, messageType: message.messageType,
      ...(message.threadId ? { threadId: message.threadId } : {}),
      reply: { text, ...(runtimeFooter ? { runtimeFooter } : {}), status: 'pending' },
      files: foregroundArtifacts.map((reference) => ({ reference, status: 'pending' })),
    };
    managedStore.rememberForegroundArtifacts(managed.owner.runId, batch);
    const confirmed = await deliverForegroundArtifacts(managedStore, managed, batch, workspaceOptions.authorizedRoot, artifactIO);
    if (confirmed) turnObligations?.markSatisfied(message.messageId, 'reply');
    else turnObligations?.markDeferred(message.messageId, 'exec_assistant_text', 'LARK_DEFER', 'Managed delivery not confirmed.');
    return;
  }
  await opts.sendReply!({
    chat_id: message.chatId,
    text,
    ...(isFeishuOpenMessageId(message.messageId) ? { reply_to: message.messageId } : {}),
    thread_id: message.threadId,
    ...(runtimeFooter ? { runtimeFooter } : {}),
  });
}

async function dispatchCodexExecActions(input: {
  opts: CodexExecDeliveryOptions;
  message: LarkMessage;
  actions: CodexExecAction[];
  parentSessionId: string | null;
  model: string | null;
  continuationPermitted: boolean;
  workspaceProject?: WorkspaceProjectBinding;
  explicitWorkspaceProject: boolean;
  managed?: ManagedRunAllocation;
  onManagedArtifact?: (reference: ManagedArtifactReference) => void;
  cronImages?: Awaited<ReturnType<typeof createCronImageStaging>>;
}): Promise<CodexExecActionExecutionResult[]> {
  const blocked = new Set(input.opts.actionPolicy?.blockedActionTypes ?? []);
  if (input.managed?.git) blocked.add('run_local_cli_tool');
  const allowedActions = input.actions.filter((action) => action.type !== 'register_artifact'
    && action.type !== 'register_cron_image' && !blocked.has(action.type));
  const allowedResults = input.opts.actionDispatcher && allowedActions.length > 0
    ? await input.opts.actionDispatcher.execute({
        message: input.message,
        actions: allowedActions,
        parentSessionId: input.parentSessionId,
        model: input.model,
        continuationPermitted: input.continuationPermitted,
        workspaceProject: input.workspaceProject,
        explicitWorkspaceProject: input.explicitWorkspaceProject,
      })
    : [];
  let allowedIndex = 0;
  const registered = new Set<string>();
  const registeredImages = new Set<string>();
  const results: CodexExecActionExecutionResult[] = [];
  for (const action of input.actions) {
    if (blocked.has(action.type)) {
      results.push({
        ok: false,
        action: action.type,
        message: input.managed?.git && action.type === 'run_local_cli_tool' ? 'Host CLI tools cannot run inside the isolated Git checkout sandbox.'
          : input.opts.actionPolicy?.reason ?? `${action.type} is unavailable for this turn.`,
      });
    } else if (action.type === 'register_cron_image') {
      let ok = false;
      try {
        if (!input.cronImages || !input.opts.onCronImage) throw new Error('Cron image registration unavailable.');
        if (!registeredImages.has(action.name)) {
          if (registeredImages.size >= CRON_IMAGE_MAX_COUNT) throw new Error('Too many Cron images.');
          input.opts.abortSignal?.throwIfAborted();
          const image = await input.cronImages.read(action.name);
          input.opts.abortSignal?.throwIfAborted();
          input.opts.onCronImage(image);
          registeredImages.add(action.name);
        }
        ok = true;
      } catch {
        // Action diagnostics must not echo a model-supplied path.
      }
      results.push({ action: action.type, ok, message: ok ? 'Registered Cron image for delivery.' : 'Cron image registration failed.' });
    } else if (action.type === 'register_artifact') {
      const { managed, opts } = input;
      let ok = false;
      try {
        if (!managed || !input.onManagedArtifact) throw new Error('Managed registration unavailable.');
        if (!registered.has(action.relative_path)) {
          if (registered.size >= MANAGED_DELIVERY_MAX_FILES) throw new Error('Too many managed artifacts.');
          opts.abortSignal?.throwIfAborted();
          const { content, sha256 } = await readManagedArtifact({
            binding: managed.artifacts, relativePath: action.relative_path, maxBytes: MANAGED_DELIVERY_MAX_BYTES,
            revalidate: () => validateManagedRunDirectory(managed, 'artifacts', [appConfig.codexExecCwd]),
          });
          if (!content.length) throw new Error('Empty managed artifact.');
          opts.abortSignal?.throwIfAborted();
          input.onManagedArtifact({ relativePath: action.relative_path, sha256 });
          registered.add(action.relative_path);
        }
        ok = true;
      } catch {
        // Do not expose a host path or unverified artifact name.
      }
      results.push({ action: action.type, ok, message: ok ? 'Registered managed artifact.' : 'Managed artifact registration failed.' });
    } else {
      results.push(allowedResults[allowedIndex++] ?? {
        ok: false,
        action: 'action_channel',
        message: input.opts.actionDispatcher
          ? `Lark exec action dispatcher returned no result for ${action.type}.`
          : 'Lark exec action dispatcher is not configured.',
      });
    }
  }
  return results;
}

async function sendCodexExecProgressMessage(
  opts: CodexExecDeliveryOptions,
  message: LarkMessage,
  content: string,
): Promise<void> {
  if (message.chatType === 'doc_comment') {
    if (!message.docComment || !opts.sendDocCommentReply) return;
    await opts.sendDocCommentReply({
      chat_id: message.chatId,
      thread_id: message.threadId ?? message.docComment.commentId,
      doc_token: message.docComment.fileToken,
      comment_id: message.docComment.commentId,
      file_type: message.docComment.fileType,
      content,
    });
    opts.recordAssistantMessage?.({
      chatId: message.chatId,
      threadId: message.threadId,
      text: content,
    });
    return;
  }

  if (!shouldSendFeishuReplyForMessage(message)) return;
  if (!opts.sendReply) throw new Error('Codex exec progress delivery requires sendReply.');
  await opts.sendReply({
    chat_id: message.chatId,
    text: content,
    ...(isFeishuOpenMessageId(message.messageId) ? { reply_to: message.messageId } : {}),
    thread_id: message.threadId,
  });
}
