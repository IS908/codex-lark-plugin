# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

## [2.23.0] - 2026-12-08

### Added
- Start the source checkout in a detached `lark` tmux session with `bash scripts/start.sh`, reusing the existing session instead of creating a duplicate (#410).
- Use `--foreground` for interactive debugging or stdio supervision. `--dry-run` remains synchronous, and startup resolves the checkout independently of the caller's working directory.

### Upgrade notes
- The source launcher now requires tmux by default. Existing service managers or MCP configurations that invoke `scripts/start.sh` must add `--foreground` to retain foreground stdio behavior. Packaged MCP and `npm start` launch commands are unchanged.

### Fixed
- Update tar, ws, and cross-spawn to resolve release-blocking security advisories. Adapt read-only dependency archive inspection to tar 8 while preserving metadata restrictions and bounded streaming validation.

## [2.22.0] - 2026-12-01

### Added
- Send PNG and JPEG charts from writable prompt Cron jobs as native Feishu image replies, with no managed workspace required. Verify the run-owned file and persist each image with the report before delivery. Track each send separately and never replay an ambiguous send (#408).

### Upgrade notes
- The durable-run database migrates from schema 11 to 12. Take a SQLite-consistent backup before upgrading if you need to roll back to an earlier plugin version.

## [2.21.0] - 2026-11-22

### Added
- Optional startup cleanup of verified managed scratch, disabled by default. Recheck retention, capacity, ownership, active references and the original filesystem baseline before claiming, isolating or clearing a run (#387).
- Preserve formal artifacts, retry inputs, caches and unknown paths. Recover interrupted cleanup from durable claims without adopting or recursively deleting partial quarantine directories.

## [2.20.0] - 2026-11-22

### Added
- Preview managed scratch cleanup eligibility with the read-only `doctor --workspace-cleanup-preview` command, including JSON output (#401).
- Report retention and protection reasons without moving files or opening the live SQLite database. Executed runs remain protected unless the preview can prove process quiescence and the original scratch contents are preserved.

## [2.19.0] - 2026-11-22

### Added
- Let operators register verified offline npm and pip artifacts for pinned projects. Foreground turns, prompt Cron runs, and Async Tasks install into their own managed directories without sharing writable dependencies (#397).
- Validate saved cache approvals and installation receipts on restart. Revoked or incompatible inputs and interrupted installs fail explicitly, without modifying existing output paths or re-running committed delivery work.

## [2.18.1] - 2026-11-22

### Fixed
- Preserve live Async Task inputs during concurrent cleanup, including records with older estimated process-start timestamps or unavailable native timestamps (#399).

## [2.18.0] - 2026-11-22

### Added
- Let operators opt pinned projects into sharing preseeded Git objects across foreground runs, prompt Cron runs, and Async Tasks. Each run has its own writable checkout and index; the original source and shared cache stay read-only (#395).
- Verify exact cache and checkout identities on replay. Stale, revoked, or incompatible selections fail explicitly, without falling back to the original source, fetching remotely, or changing existing files.

## [2.17.0] - 2026-11-22

### Added
- Offer opt-in managed scratch and formal artifact directories for foreground turns, prompt Cron runs, and Async Tasks (#393).
- Preserve verified attachment and checkpoint references independently of scratch, with restart-safe replay and retry staging.
- Reject overlapping source projects, unprotected directory ancestry, and changed directory or artifact identities. Managed storage does not migrate existing files or enable workspace cleanup.

## [2.16.0] - 2026-11-21

### Added
- Let operators register multiple workspace source roots and select a project for exec-mode sessions, prompt Cron runs, and Async Tasks without widening filesystem permissions.
- Pin canonical project bindings in stored sessions and runs; reject directories that have moved, been replaced, or fallen outside the authorized root.

### Changed
- Process Feishu messages individually in the chat queue so commands stay attached to the event and sender that issued them.

## [2.15.0] - 2026-11-21

### Added
- Add a read-only doctor mode for workspace storage inventory, reporting apparent and allocated sizes, storage categories, large entries, and incomplete scans.

## [2.14.4] - 2026-11-20

### Fixed
- Respect explicit Cron Job IDs or names in commands that quote a different Job's report.
- Allow owners to remove stale chat allowlist and no-mention entries without requiring Feishu access to the chat.
- Use the official Lark CLI repository consistently in the README.

## [2.14.3] - 2026-11-20

### Fixed
- Rebuild the marketplace runtime with locked dependencies and verify bundle parity in CI after a clean install.

## [2.14.2] - 2026-11-16

### Fixed
- Use the English `Source task:` label in generated Cron report footers while preserving the original task name, stable Job ID, and persisted source mapping.

## [2.14.1] - 2026-11-15

### Changed
- Remove pause, view, and run-now buttons from new Cron result cards while retaining the source footer and restart-safe message-to-Job mapping for conversational controls.
- Resolve Cron controls from direct quotes and topic roots, guide quoted view/pause/update/rerun actions to the trusted Job ID, and include the Job display name in mutation results.

### Fixed
- Reject quoted updates and reruns when the source report belongs to a deleted and recreated Job instance, and recognize “再运行一次” as an exact rerun command.

## [2.14.0] - 2026-11-15

### Added
- Persist confirmed Cron delivery message IDs against their exact Job and Run in SQLite, including split, fallback, partial, failure, and expiry-report delivery paths, so direct quoted-message controls remain accurate after restart.
- Add source footers and creator-authorized pause, view, and run-now controls to generated Cron report cards, with exact Job-instance fencing and cross-chat rejection.
- Add deterministic quoted and explicit-name Cron commands, concise bounded candidates for unmapped historical messages, and an explicit `get_job` detail operation while keeping default Job lists free of prompt/content bodies.

### Changed
- Route card buttons and natural-language controls through one authorization and state-transition service. Pausing stops future scheduled admissions without cancelling an in-flight Run, and immediate runs use the existing durable admission path.

### Fixed
- Suppress `[LARK_DEFER]` and `[LARK_NO_REPLY]` control sentinels before every user-visible delivery path.
- Refresh vulnerable production dependencies in the root and packaged-plugin graphs and remove the obsolete scoped `ip-address` override after `express-rate-limit` adopted a patched compatible range.

## [2.13.3] - 2026-09-04

### Security
- Refreshed `fast-uri` and `qs` to patched releases in both production dependency graphs, rebuilt the marketplace runtime, and added registry-backed pull-request and weekly dependency audits.

## [2.13.2] - 2026-09-04

### Changed
- Split continuation SQLite database initialization, persisted row codecs, and state/outbox transition projection out of the repository facade while preserving its public contract and durable behavior.

## [2.13.1] - 2026-09-04

### Added
- Added a sanitized marketplace workflow screenshot plus dedicated privacy policy and terms of use documents.

### Fixed
- Reject empty or missing marketplace screenshots and placeholder legal links in the plugin adapter smoke test.

## [2.13.0] - 2026-08-30

### Added
- Added server-owned native Feishu @mention resolution for generated text replies, Schema 2.0 cards, and Cron prompt reports. Only unique current-chat display names resolve; unknown or ambiguous names, email addresses, Markdown code, and roster lookup failures preserve the original visible text.

### Changed
- Added `im:chat:readonly` as a recommended `$lark:configure doctor` capability so missing roster access is visible without blocking startup or message delivery.

### Fixed
- Keep generated CardKit mention tags intact across long-message chunk boundaries and preserve the original `@display name` text in cached quoted-card context.

## [2.12.6] - 2026-08-26

### Added
- Added weekly multi-directory Dependabot updates with risk-aligned dependency groups, plus a documented aggressive-but-compatible upgrade policy and smoke coverage that keeps root and marketplace manifests synchronized.

### Changed
- Upgraded the Lark channel SDK stack, Feishu Node SDK, Zod, cron parser, dotenv, tsx, esbuild, TypeScript, and Node 24 type declarations to their latest compatible stable releases.
- Migrated the architecture guard to TypeScript 7's project snapshot and structured AST APIs after the legacy package-root Compiler API was removed.

### Fixed
- Silenced dotenv 17's own environment banner so plugin startup and dry-run continue to keep MCP stdout free of non-JSON-RPC output.

## [2.12.5] - 2026-08-10

### Fixed
- Restore the current sender's private profile context for ordinary group turns while keeping broad profile/memory introspection public-only, and bind resumable group sessions to both the visibility mode and sender identity to prevent cross-user private-context reuse.

## [2.12.4] - 2026-08-09

### Security
- Restrict every group-chat profile enrichment to the public tier and rotate legacy group Codex sessions before resuming, preventing previously injected private profile context from crossing the recipient boundary.
- Reject credential, token, and account-identifier material from profile, episode, and skill writes; filter matching content from existing memory reads; and audit profile-tier access decisions without logging memory text.

## [2.12.3] - 2026-08-08

### Security
- Removed stale `fast-uri` and Hono overrides so the MCP SDK resolves patched compatible releases, and narrowed the required `ip-address` override to the vulnerable exact dependency under `express-rate-limit`.
- Added offline lockfile regression checks, root/plugin dependency synchronization checks, and mandatory production audits to the release checklist.

## [2.12.2] - 2026-07-31

### Fixed
- Clarify that marketplace installations start with Codex while manual startup commands are source-only, and enforce exact full-tree synchronization between canonical and packaged Skill directories.

## [2.12.1] - 2026-07-30

### Fixed
- Distinguish complete, partial, and unavailable Codex exec runtime metrics; report successful unique Skill loads and observable subagent spawns without presenting heuristic misses as authoritative zeroes.

## [2.12.0] - 2026-07-28

### Changed
- Made root `src/` the single application source tree and changed the marketplace wrapper to run generated `start`, `stop`, and `doctor` bundles without a checked-in TypeScript source mirror.

## [2.11.1] - 2026-07-28

### Security
- Upgraded the Lark and MCP SDK dependency lines and refreshed transitive security overrides for Axios, Hono, fast-uri, protobufjs, and body-parser.
- Cleared all production findings from `npm run audit:deps` in both the root and packaged-plugin dependency graphs.

## [2.11.0] - 2026-07-28

### Added
- Added `$lark:configure doctor`, a safe read-only live diagnostic for local configuration, Node.js, Lark credentials, application identity, tenant permissions, WebSocket mode, and event-subscription readiness.
- Added success, warning, failure, environment-only configuration, and secret-redaction smoke coverage for the doctor report.

### Changed
- Updated setup guidance to use the current reaction write scope and document the reaction read scope required by reaction events.

## [2.10.0] - 2026-07-27

### Added
- Added a typed canonical schema for all supported `LARK_*` configuration keys, including defaults, constraints, sensitivity, localized descriptions, and feature ownership.
- Added generated English and Chinese configuration references plus CI checks for `.env.example`, configure-skill, README default, and packaged-plugin drift.

### Changed
- Route runtime environment parsing and validation through the canonical schema, including strict accepted values for boolean settings.

### Fixed
- Preserve an explicitly empty `LARK_ACK_EMOJI` so operators can disable the inbound acknowledgement reaction as documented.

## [2.9.0] - 2026-07-19

### Added
- Added a generic SQLite Durable Run kernel shared by Async Task, Cron prompt, and Cron message workloads, with workload-specific contracts and independent concurrency quotas.
- Added process-level crash coverage across admission, execution, Attempt/outbox commit, and Feishu delivery commit boundaries.

### Changed
- Changed Scheduler to scan JSON definitions and idempotently admit Runs only; durable workers now own execution, lease recovery, retry, and outbox delivery in one direct cutover with no legacy fallback or dual write.
- Kept Cron definitions and per-Job schedule cursors in JSON while making SQLite Run/Attempt/outbox records authoritative for execution and delivery history.
- Made `LARK_CONTINUATION_ENABLED` control Async Task only; Cron remains available whenever shared durable persistence initializes successfully.

### Fixed
- Separated Cron execution retry from Feishu delivery retry so a generated report is never regenerated due to delivery failure, and ambiguous external outcomes are not blindly replayed.
- Added stable Feishu delivery UUIDs, exact Job revision/Run projection fences, permanent-target auto-pause, and standalone scheduled delivery that cannot attach to or clear state for unrelated chat turns.
- Preserved completed Cron JSON runtime projections across duplicate schedule scans and hardened the asynchronous audit-log smoke test against timing races.
- Renewed execution and delivery leases through the routed production repository, terminalized stale queued and active Runs with workload-owned failure delivery, persisted the external-send boundary so only safe pre-send claims replay, added bounded retry backoff and poison-envelope terminalization, fenced manual versus scheduled projections and max-age commits, blocked nested Cron/background actions, repaired admission state before workers start, and stopped scheduled/manual admission before worker shutdown.
- Reconciled Cron JSON compatibility state from the latest authoritative SQLite Run/outbox snapshot on every scheduler scan (including paused manual Jobs), classified Feishu 408/5xx responses as unknown instead of replayable, kept expired-attempt recovery exclusively worker-owned, and atomically released shutdown claims when execution had been marked but not invoked.
- Terminalized expired pre-execution crash recovery without consuming another Attempt or retaining the Job concurrency key, and deferred terminal JSON projection until the pending projection succeeds so reconciliation preserves `run_count`, `last_run_at`, and permanent-target auto-pause ordering.
- Restored bounded Cron prompt retries for explicitly retry-safe failures before Codex execution starts, while preserving started or unknown execution outcomes as terminal and never replaying them blindly.
- Added a shared typed pre-start retry classifier, handled child-process stdin failures without terminating the plugin, and added a deterministic check that rejects stale packaged runtime bundles.

## [2.8.2] - 2026-07-19

### Changed
- Reserve the final two Async Task attempts for artifact finalization, verification, and delivery instead of allowing exploratory work to consume the entire budget.
- Expose execution, artifact, and delivery state independently in task diagnostics, including precise terminal reasons, unmet criteria, resume availability, and the next best action.

### Fixed
- Preserve verified checkpoints and copy SHA-256-validated managed artifacts when retrying partial, blocked, or failed tasks.

## [2.8.1] - 2026-07-19

### Fixed
- Let `npm run stop` safely recognize the packaged `node runtime/index.js` process while preserving UID, PID start-time, and lock ownership validation.

## [2.8.0] - 2026-07-19

### Added
- Persist immutable authenticated source facts and evidence-based task contracts separately from model-authored continuation state.
- Add outcome-driven checkpoint verification, attempt deltas, bounded convergence, and factual progress reporting for collaborative background execution.
- Add tool-agnostic durable failure categories, bounded automatic recovery, and creator/owner-authorized `waiting_user` resume through `/task resume` or an interrupt-message reply.

### Changed
- Migrate continuation storage directly to schema v9 with execution phases, recovery diagnostics, durable interrupts, and tool-call identity keyed by Job, logical step, and request hash.
- Require an explicit per-tool `retrySafeStructuredValidation` contract before an executed validation envelope may authorize automatic retry.

### Fixed
- Prevent blind replay after ambiguous execution, process restart, legacy schema migration, repeated invalid invocations, or model-declared retries on opaque side-effecting steps.
- Preserve normalized failure diagnostics and recovery decisions in task status and terminal delivery while keeping sensitive output redacted.

## [2.7.0] - 2026-07-17

### Added
- Add creator-authorized `run_job` exec actions that immediately execute an existing cronjob through the live scheduler while preserving its persisted prompt, model, target, identity, and report-delivery path.
- Derive a trusted `quoted_cronjob_id` from same-chat bot-message routing metadata so quoted report reruns select the original cronjob instead of reconstructing it as a continuation.

### Changed
- Hide `create_continuation_job` from ordinary and merely heavy foreground turns. The action is exposed and permitted only when the current user text explicitly requests background execution, monitoring, waiting, or completion notification.
- Preserve future cron schedules and paused state during manual reruns, reject overlapping runs, and carry per-job model overrides through the normal scheduler execution path.

### Fixed
- Narrow follow-up promise detection to unresolved assistant commitments while ignoring quoted lines, fenced code, design discussion, and unrelated structured actions.

## [2.6.0] - 2026-07-17

### Added
- Add creator/owner-authorized `/task retain <job_id> on|off` and SQL-backed `/task list --status <csv>` filtering with `pending` and `running` lifecycle aliases.

### Changed
- Migrate continuation storage directly to schema v6 with a persisted retain flag. Automatic retention now requires a delivered terminal event and TTL expiry from `completed_at`.
- Delete detailed attempts, local tool-call rows, progress events, and managed artifacts while preserving a compact terminal tombstone.

### Fixed
- Serialize retain mutations against cleanup, keep failed cleanup state retryable, and emit one sanitized audit result for every automatic cleanup attempt.

## [2.5.0] - 2026-07-17

### Added
- Deliver one bounded factual progress update for each committed continuation `continue`, keyed idempotently by Job and Attempt ID, with per-event diagnostics in `/task status`.

### Changed
- Default continuation execution to at most five attempts plus the existing total-time budget, add penultimate/final convergence prompts, and convert an invalid final `continue` deterministically into a useful `partial` result.
- Directly migrate the SQLite outbox to schema v5 multi-event records. Terminal delivery has priority and supersedes progress that is still safely known to be undelivered.

### Fixed
- Accept `partial` and `blocked` terminal markers in Lark delivery, preserve stable retry keys for every progress/terminal event, and resolve cancellation races without blindly resending stale progress.

## [2.4.0] - 2026-07-17

### Changed
- Derive continuation capability profiles exclusively from the authenticated sender: the owner and current `allowed_user_ids` members now receive `trusted_personal_workspace` automatically, while users admitted only through `allowed_chat_ids` remain `bounded`.
- Remove model-controlled `capability_profile` from the continuation action contract. `requested_paths` is now optional and defaults to the canonical working directory while remaining preflight and audit metadata rather than a capability grant.

### Security
- Preserve per-attempt trusted-identity revalidation, persisted permission snapshots, and forced sanitized Job/attempt traces while preventing action payloads from selecting their own authority.

## [2.3.0] - 2026-07-17

### Added
- Added an explicit `trusted_personal_workspace` continuation profile for the configured owner and current `allowed_user_ids` members, with canonical `requested_paths`, Codex `disk-full-read-access`, sandbox network access, and trust-based external operations.
- Force sanitized command/tool traces for trusted continuation attempts, correlated by durable Job ID and attempt ID even when ordinary exec tracing is disabled.

### Changed
- Persist semantic capability profile, requested paths, network mode, and external-side-effect mode in the existing permission envelope while reading pre-2.3.0 envelopes conservatively as `bounded`.
- Correlate continuation audit lines by Job ID and record the permission snapshot before execution; revalidate trusted-profile creator eligibility before every attempt.

### Security
- Keep `bounded` as the implicit default with network and external effects disabled. Trusted authority requires explicit task opt-in plus owner or `allowed_user_ids` eligibility; removal from that list blocks later attempts.

## [2.2.2] - 2026-07-17

### Fixed
- Clarified that continuation `required_tools` contains only configured parent-owned host CLI names; routine Codex filesystem and shell capabilities are no longer suggested as declarations.
- Reject unknown continuation host-tool names before Job persistence, while keeping exact configured tools available and revalidated at execution time.
- Require structured continuation array fields to use `[]` when unused instead of nullable arrays, preventing otherwise valid completed outcomes from failing local validation.

## [2.2.1] - 2026-07-17

### Fixed
- Replaced the unsupported top-level continuation `oneOf` output schema with a strict required-and-nullable wire shape accepted by Codex structured outputs, while retaining local discriminated outcome validation.
- Classified rejected output schemas and unsupported Codex CLI schema flags as stable non-retryable failures instead of repeatedly reporting a generic process error.
- Added sanitized process-level failure records to continuation traces so `get_run_trace(source=continuation)` can diagnose attempts that fail before any tool event is emitted.

## [2.2.0] - 2026-07-17

### Added
- Added `LARK_CONTINUATION_WORKING_ROOT` so operators can authorize a dedicated absolute workspace tree while continuation actions select only relative existing directories beneath it.
- Added persisted continuation permission envelopes for filesystem root/mode, declared host tools, disabled network, and reserved approval mode, with conservative SQLite v1/v2 migration.
- Added creator/owner-authorized `get_run_trace(source=continuation)` lookup by stable continuation Job ID.

### Changed
- Revalidate continuation working directories against both the creation snapshot and current operator root before every step; the stricter filesystem mode and current host-tool policy always win.

### Security
- Reserved `approval.mode=interactive` without enabling it: Jobs carrying that future protocol value fail closed until an identity-bound, expiring, one-time approval coordinator is implemented.

## [2.1.0] - 2026-07-17

### Added
- Added one explicitly declared `run_local_cli_tool` request per persistent continuation step. The configured command runs through the parent-owned host bridge while the Codex continuation process remains sandboxed and network-disabled.
- Added a SQLite v2 per-job/per-step tool invocation ledger with completed-result recovery and ambiguous-outcome blocking, plus schema migration and restart coverage.

### Changed
- Bound continuation `required_tools` entries to exact names from `local-cli-tools.json`; runtime execution still revalidates the persisted creator against the current per-tool caller, argument, environment, timeout, and output policy.
- Added structured tool-result reinjection into the same continuation Codex session and documented how to request configured tools for new background tasks.

### Security
- Persist only the tool name and a SHA-256 request fingerprint instead of raw CLI arguments. Tool output remains bounded and redacted, and calls left in progress after an interruption are never replayed automatically.

## [2.0.0] - 2026-07-17

### Added
- Added a durable continuation runtime for foreground Codex turns that need bounded background execution, with structured creation actions, dedicated Codex sessions, SQLite checkpoints/leases/attempts, crash recovery, cancellation, retries, artifact boundaries, retention, and parent-owned `/task` commands.
- Added transactional terminal outbox delivery to the originating Feishu IM thread or document-comment thread, using stable IM UUIDs and bounded comment marker reconciliation for ambiguous provider results.
- Added compact Job/attempt diagnostics, authorization-safe creator/owner controls, degraded continuation startup, and cross-process restart coverage.

### Changed
- Raised the required Node.js version to 24.15.0 and switched directly to the built-in `node:sqlite` implementation without a legacy continuation path or rollout mode.
- Tightened lifecycle promises so only a successfully committed `create_continuation_job` action permits future-work language; unrelated actions and defer markers no longer do.

### Security
- Background continuation execution forces approval policy `never`, disables sandbox network access, ignores user Codex configuration, restricts writable paths, derives identity and delivery routes from trusted events, redacts credential-like values from persisted model outcomes, and omits task bodies and credentials from diagnostics.

## [1.21.4] - 2026-07-16

### Fixed
- Replaced internal lifecycle-guard diagnostics with a concise English user message when a Codex reply makes an unsupported follow-up promise.
- Recorded guarded cronjob runs as failed after the notice is delivered, while preserving internal diagnostics and avoiding duplicate error messages.

## [1.21.3] - 2026-07-15

### Fixed
- Fixed trusted no-mention group handling so clear Chinese commands, including Lark Minutes summary requests, enter the Codex pipeline instead of being dropped by `no_mention_trigger`.
- Added safe SDK drop diagnostics for no-mention allowlist and trigger-heuristic decisions without logging message content.

## [1.21.2] - 2026-07-14

### Changed
- Added architecture guardrails, documentation, and test integration so dependency cycles and restricted imports stay at an empty baseline.
- Extracted shared Lark, transport, job, cronjob diagnostic, and timezone contracts out of implementation-heavy modules.
- Slimmed the entrypoint into focused bootstrap/application-service wiring.
- Split architecture hotspots into dedicated Codex exec action schemas/registry, scheduler policy, synthetic job-thread contracts, reply routing policy, and profile memory policy modules.

## [1.21.1] - 2026-07-13

### Fixed
- Hardened `/new` by persisting a per-chat/thread generation boundary with cutoff metadata, clearing the session pointer atomically with the boundary update, and filtering pre-boundary recent/quoted/root/hydrated raw context before prompt assembly.
- Preserved buffered context when `/new` distillation succeeds but boundary persistence fails, capped persisted handoff summaries, and stopped debug logs from recording enriched prompt content.

## [1.21.0] - 2026-07-13

### Added
- Added `/help`, `/flush`, and `/new` realtime chat commands. `/help` is generated from the shared command definition, `/flush` manually distills buffered context without changing the current Codex session, and `/new` distills buffered context before clearing the current chat/thread session pointer.
- Added conversation-buffer flush coverage for thread-scoped manual flushes, failure preservation, and duplicate-trigger handling.

## [1.20.2] - 2026-07-13

### Changed
- Shortened displayed trace `run_id` values in local logs to a centralized 16-character display form while keeping full `run_id` query matching intact.

## [1.20.1] - 2026-07-13

### Fixed
- Changed `get_run_trace` without an explicit `run_id` to return all matching runs for the authorized `log_id` instead of only the latest record group.
- Added per-tool `run_id` fields for aggregated trace results and excluded runtime metrics summary lines from tool-call trace query results.

## [1.20.0] - 2026-07-12

### Added
- Added bounded `get_run_trace` exec actions for sanitized local Codex tool-call trace summaries scoped to the current/quoted message or an authorized cronjob.
- Added per-run trace identifiers so repeated executions of the same message or cronjob can be queried independently.

### Changed
- Cronjob prompt trace records now use the stable `job_id` as `log_id` instead of the display name.
- Documented trace `log_id`/`run_id` semantics and the bounded trace-query authorization model.

## [1.19.3] - 2026-07-12

### Fixed
- Made normal `/access` status and mutation responses privacy-safe by avoiding full configured ID lists and internal access-control field names.
- Added explicit owner-only `/access admin list users|chats|no-mention` commands for full runtime access inspection.
- Standardized `/access` user-facing responses to concise English across user, chat, and no-mention operations.

## [1.19.2] - 2026-07-11

### Fixed
- Clarified `run_local_cli_tool` as an optional sandbox host-tool bridge, not an exclusive route for external systems.
- Exposed the exec action prompt only when sandboxed exec has configured allowlisted host tools, and showed real configured tool names instead of a placeholder.
- Removed the prompt rule that pushed GitHub/GitLab/Jira/Linear actions toward drafts when no matching host bridge was configured.

## [1.19.1] - 2026-07-11

### Fixed
- Resolved `/access add/remove chat current|here|当前群聊` from the current Feishu event instead of accepting placeholder text.
- Added chat ID format and Feishu `chat.get` accessibility validation before access-control chat/no-mention writes.
- Added clear idempotent mutation messages and coverage for `/access`, `manage_access_control`, and exec action bridge access-control paths.

## [1.19.0] - 2026-07-11

### Added
- Added runtime access control at `~/.codex/channels/lark/runtime-config/access-control.json` with owner-only `/access` and `manage_access_control` list/add/remove operations.
- Added smoke coverage for runtime access-control loading, mutation, owner authorization, and audit logging.

### Changed
- Moved access control, local CLI allowlists, and L2 privacy rules into `runtime-config/`; legacy env/path overrides for those runtime files are ignored.
- Both legacy OpenAPI and Channel SDK inbound paths now read the same access-control snapshot.
- `/model` remains available to normal chat users, but model control attempts are now recorded in the audit log.

## [1.18.2] - 2026-07-11

### Fixed
- Disabled the Channel SDK's upstream mention gate so `LARK_GROUP_NO_MENTION_CHAT_IDS` is evaluated by the plugin as the single source of truth.
- Recognized short Chinese no-mention questions such as `原因定位了吗` in trusted groups while preserving chatter/noise rejection.

## [1.18.1] - 2026-07-11

### Changed
- Scoped the no-mention group low-confidence prompt instruction to only turns that actually carry `unmentioned_group_trigger=true`, reducing unrelated prompt noise for normal @bot, private, cronjob, and reaction turns.

## [1.18.0] - 2026-07-11

### Added
- Added `LARK_GROUP_NO_MENTION_CHAT_IDS` for trusted groups that may trigger Codex without an explicit @bot mention.
- Added a conservative no-mention group gate: top-level messages must look like a clear question or command, thread replies may enter with low-confidence no-reply prompting, and bot-originated messages are dropped.

## [1.17.0] - 2026-07-11

### Added
- Added compact Codex exec runtime metrics footers for generated Feishu/Lark card replies, including elapsed time, tool/skill/subagent counts, and threshold-gated token usage.
- Added `LARK_CARD_FOOTER_METRICS_ENABLED` and `LARK_CARD_FOOTER_METRICS_TOKEN_USAGE_THRESHOLD`.

### Changed
- Codex exec now captures `cached_input_tokens` from `turn.completed.usage` and writes per-turn runtime metrics summaries to local debug logs and trace logs when trace is enabled.
- Generated card footer handling now preserves business/model footer text before bridge-injected runtime metrics and replaces an existing runtime metrics line instead of appending duplicates.

## [1.16.0] - 2026-07-10

### Added
- Added `/model`, `/model <model-id>`, and `/model reset` for per-chat/thread Codex exec model overrides in realtime Feishu/Lark chats.

## [1.15.6] - 2026-07-10

### Changed
- Render local debug, audit, and trace log timestamps in `LARK_CRON_TIMEZONE` with an explicit UTC offset.
- Shortened compact/hidden codex exec trace records to tool/type, status, trace id, duration, and sanitized payload while keeping full trace records detailed.
- Changed debug log lines from bracket-wrapped text to compact `time scope message` lines.

## [1.15.5] - 2026-07-10

### Fixed
- Shipped a checked-in bundled runtime for the Lark plugin wrapper so Codex plugin cache startup no longer depends on `node_modules` or `tsx` being present.
- Added a no-`node_modules` runtime-package smoke test to guard MCP startup from regressing before the `initialize` response.

## [1.15.4] - 2026-07-10

### Fixed
- Kept MCP stdio startup alive when the Lark SDK runtime cannot initially resolve or reach Feishu, retrying the channel connection in the background and starting channel-dependent services only after the runtime connects.

## [1.15.3] - 2026-07-09

### Fixed
- Hid stale `next_run_at` values from paused cronjob update receipts, list output, and codex exec job actions while preserving active-job next-run formatting.

## [1.15.2] - 2026-07-08

### Added
- Added monthly gzip archival and retention for local debug/audit/trace logs.

### Changed
- Moved default debug/audit/trace log paths under `~/.codex/channels/lark/logs/` instead of placing loose log files in the channel root.
- Documented log archive retention and ignore patterns for custom project/workdir log paths.

## [1.15.1] - 2026-07-07

### Removed
- Removed provider-specific GitHub issue/proposal/low-risk PR MCP tools and codex exec actions from the core Lark plugin boundary.
- Removed the built-in `plugin-self-review` and `plugin-low-risk-auto-fix` preset job creator; external project-governance workflows should be configured through user skills, custom MCP tools, or allowlisted `run_local_cli_tool` wrappers.
- Removed `LARK_GITHUB_*` configuration fields and obsolete issue-proposal smoke coverage.

## [1.15.0] - 2026-07-07

### Added
- Added direct `create_github_issue` MCP and codex exec actions for explicitly authorized GitHub issue filing, keeping proposal approval as a separate periodic-review policy path.

## [1.14.0] - 2026-07-06

### Added
- Added a low-priority Lark/Feishu reply presentation guideline so longer replies prefer lightweight Markdown structure while preserving short replies, code, logs, JSON, diffs, command output, action blocks, and explicit user formatting.

## [1.13.1] - 2026-07-06

### Fixed
- Restored local diagnostic logs to compact human-readable text lines instead of JSONL.
- Added codex exec trace log ids so ordinary message-triggered turns use the source message id and cronjob prompt turns use the cronjob name.
- Kept trace/audit redaction, truncation, and rotating append behavior while updating smoke coverage and docs for the text-line format.

## [1.13.0] - 2026-07-06

### Changed
- Changed `audit.log` from whitespace-delimited text to JSONL records with `at`, `kind`, `tool`, `outcome`, `caller`, and redacted `args` fields.
- Added `kind: "trace"` to codex exec tool trace records so local diagnostic logs share a common JSONL envelope.
- Documented the canonical local diagnostic JSONL format and clarified audit/trace rotation settings.

## [1.12.5] - 2026-07-06

### Changed
- Removed the legacy `LARK_CODEX_DELIVERY_MODE=notification` delivery path. Chat, doc-comment, reaction, and cron prompt turns now always use codex exec delivery.
- Kept stale `LARK_CODEX_DELIVERY_MODE=exec` as a harmless no-op for upgrade compatibility, while `LARK_CODEX_DELIVERY_MODE=notification` now fails config validation and points operators to package downgrade rollback.
- Updated scheduler prompt-job execution so missing prompt runners produce explicit Feishu error reports instead of falling back to MCP channel notifications.

### Removed
- Removed the `notifications/Codex/channel` delivery branch, channel notification metadata builder, and notification delivery smoke coverage.

## [1.12.4] - 2026-07-06

### Changed
- Removed the pre-SDK channel runtime selector and legacy WebSocket startup path. The SDK channel runtime is now the only live runtime.
- Kept stale `LARK_CHANNEL_RUNTIME=sdk` as a harmless no-op for upgrade compatibility, while `LARK_CHANNEL_RUNTIME=legacy` now fails config validation and points operators to package downgrade rollback.

### Removed
- Removed the legacy raw message normalizer, legacy reaction event mapper, and legacy inbound image-download branch that were only used by the pre-SDK runtime.

## [1.12.3] - 2026-07-06

### Changed
- Extracted issue proposal lifecycle logic into `issue-proposal-service`, making MCP issue proposal tools and codex exec issue proposal actions thin adapters over the same visibility, mutation authorization, GitHub issue filing, and low-risk PR creation paths.

### Added
- Added `issue-proposal-lifecycle-parity-smoke` coverage to compare persisted proposal state, list visibility, authorization failures, and rejection behavior across MCP and exec surfaces.

## [1.12.2] - 2026-07-06

### Changed
- Extracted shared cronjob lifecycle logic into `job-service`, making MCP job tools and codex exec job actions thin adapters over the same visibility, reference resolution, owner check, schedule parsing, create/update/delete persistence, and runtime initialization paths.

### Added
- Added `job-lifecycle-parity-smoke` coverage to compare persisted job state across MCP create/update and exec create/upsert surfaces.

## [1.12.1] - 2026-07-06

### Fixed
- Unified new cronjob runtime initialization across MCP `create_job`, exec `create_job` / `upsert_job`, and default review presets so all creation paths persist the same diagnostic runtime schema.

## [1.12.0] - 2026-07-06

### Changed
- Replaced the visible `codex exec` action marker protocol with a required parent-owned JSONL side channel for structured Lark actions, so stdout is always user-visible reply text and malformed action requests fail through the side-channel diagnostics.

### Added
- Added side-channel retention cleanup and smoke coverage for action file permissions, token/schema validation, identity-field rejection, action ordering, and stale turn cleanup.

## [1.11.1] - 2026-07-06

### Fixed
- Tightened `codex exec` action-block parsing so ordinary reports that mention `<LARK_ACTIONS_JSON>` inline, inside code fences, after trailing text, or without a closing marker are delivered as normal text instead of parser errors.
- Mark cronjob runs with complete but invalid action blocks as failed reports and preserve the original Codex output tail in diagnostics instead of sending `Invalid Lark action block` as a successful scheduled-job result.

## [1.11.0] - 2026-07-06

### Added
- Added optional local `codex exec --json` tool execution tracing with `LARK_CODEX_EXEC_TOOL_TRACE`, `LARK_CODEX_EXEC_TOOL_TRACE_MODE`, and `LARK_CODEX_EXEC_TRACE_LOG`.
- Added sanitized compact/full/hidden trace modes for tool events without rendering tool traces into Feishu replies.

## [1.10.2] - 2026-07-06

### Fixed
- Bound quoted-message fetch/download transport methods before invoking them so `send_message` with `quoted_message:first_image` keeps the `LarkTransport` instance context.

## [1.10.1] - 2026-07-06

### Added
- Added `quoted_message:first_image` as a `send_message` image source for single-image and rich text+image exec replies.

### Fixed
- Preserved quoted message image attachment metadata during message hydration so exec media actions can download and re-upload quoted images with the plugin runtime identity.

## [1.10.0] - 2026-07-06

### Added
- Added ordered `kind=rich` `send_message` payloads for `codex exec`, supporting text plus image parts with Feishu post delivery and ordered split fallback.
- Documented the outbound message support matrix and unsupported fallback behavior for text, rich post, image, file, audio/video, and interactive card forms.

### Changed
- Expanded exec media reply validation so rich payloads verify that all referenced image parts were delivered.
- Tightened `send_message` payload parsing so unsupported media kinds are rejected instead of silently degrading.

## [1.9.8] - 2026-07-06

### Added
- Added the first `codex exec` structured `send_message` media action for plugin-owned image/file replies, supporting local paths and the current inbound message's first downloaded image.

### Fixed
- Avoid sending an empty text message before media-only image/file replies, and count uploaded attachment messages in reply results.

## [1.9.7] - 2026-07-06

### Changed
- Removed built-in `gh` CLI compatibility from approved issue proposal filing; the built-in path now uses token-backed GitHub HTTP only, while host-local issue creation commands must be explicitly configured through `local-cli-tools.json`.
- Clarified issue proposal action prompts, docs, `.env.example`, and configure skill text so `tool` overrides are configured local tool names, not raw executable names.

### Fixed
- Added regression coverage to reject raw `tool: "gh"` issue filing overrides and to keep failed proposal filing attempts auditable.

## [1.9.6] - 2026-07-04

### Added
- Added structured diagnostics for prompt cronjob Codex exec runs, including run metadata, observable stage timings, diagnostic-only progress snapshots, redacted stdout/stderr tails on exec failures, and persisted runtime diagnostics for timeout triage.

## [1.9.5] - 2026-07-04

### Fixed
- Synced runtime configuration defaults across `.env.example`, README docs, and the configure skill, and added a config-surface smoke test to catch future drift from runtime `LARK_*` settings.

## [1.9.4] - 2026-07-04

### Fixed
- Changed approved issue-proposal filing to use built-in `gh issue create` first, with GitHub HTTP API fallback when a token is configured, while retaining explicit local CLI tool overrides for advanced setups.

## [1.9.3] - 2026-07-04

### Fixed
- Exposed `P0` consistently in the issue-proposal action prompt and MCP tool field description, matching the stored proposal schema.

## [1.9.2] - 2026-07-04

### Fixed
- Removed startup-time `npm install` lifecycle hooks from the root and plugin package manifests, so MCP startup no longer performs dependency installation work on every launch.

## [1.9.1] - 2026-07-04

### Fixed
- Allowed `npm start -- --dry-run` to validate local startup wiring without real Lark app credentials, while keeping live startup strict about missing `LARK_APP_ID` / `LARK_APP_SECRET`.

## [1.9.0] - 2026-07-03

### Added
- Added a guarded low-risk PR proposal path for periodic review workflows: eligible issue proposals can call an allowlisted `gh_low_risk_pr_create` local CLI wrapper through `create_low_risk_pr_from_proposal`, record the PR URL, and still never merge or release automatically.

## [1.8.3] - 2026-07-03

### Fixed
- Routed prompt cronjobs through the same `codex exec` delivery path as chat messages in `exec` mode, so scheduled prompt reports start real Codex turns and persist success/failure instead of waiting for the watchdog timeout after a channel notification is only acknowledged.

## [1.8.2] - 2026-07-03

### Changed
- Moved the disabled default `plugin-self-review` cronjob preset one hour earlier to `weekly on fri at 17:00`; the low-risk auto-fix preset remains `weekly on fri at 18:00`.

## [1.8.1] - 2026-07-03

### Fixed
- Changed the disabled default self-review and low-risk auto-fix cronjob presets to `weekly on fri at 18:00`, while keeping both jobs paused until the maintainer explicitly enables them.

## [1.8.0] - 2026-07-03

### Added
- Added a durable issue-proposal workflow for periodic Codex reviews: review jobs can create/list/reject local proposals, then file GitHub issues only after explicit maintainer approval through an allowlisted `gh_issue_create` local CLI tool.
- Added Codex exec action bridge support for issue proposals and for creating disabled-by-default self-review / low-risk auto-fix cronjob presets.
- Added `create_default_review_jobs`, which preconfigures `plugin-self-review` and `plugin-low-risk-auto-fix` as paused jobs so users must explicitly enable them before any self-review or self-fix automation runs.

## [1.7.10] - 2026-07-02

### Fixed
- Added an explicit per-job `meta.timezone` field for cronjobs, with legacy-job backfill from `LARK_CRON_TIMEZONE`, so changing the global default no longer silently retimes existing jobs.
- Evaluated scheduler `next_run_at` and missed-run recovery using each job's stored timezone, while keeping persisted timestamps in UTC ISO format.
- Updated job creation, update, listing, and Codex exec action bridge responses to accept/render IANA timezones and show both wall-clock time and UTC.

## [1.7.9] - 2026-07-02

### Fixed
- Added durable cronjob run/output/delivery status fields so report-like scheduled jobs expose whether the latest run started, generated output, and was delivered through Feishu.
- Ensured prompt cronjob reports are user-visible through the Feishu channel: successful reports are recorded only after `reply` delivery succeeds, notification failures send an error report to the target chat, and pending prompt runs emit a Feishu error report if Codex never replies.
- Routed transient error-report delivery failures back through the scheduler retry loop instead of silently marking the report failed on disk.

## [1.7.8] - 2026-07-02

### Fixed
- Changed generated rich Markdown Feishu cards to aitask-style body-only Schema 2.0 cards with `config.width_mode="fill"` and no generated `header`/`template`, so automatic rich replies render like Markdown content instead of traditional app cards.
- Aligned Markdown table card elements with aitask by using stable `c0`/`c1` column keys, auto-width text columns, and the same compact gray header style.

## [1.7.7] - 2026-07-02

### Fixed
- Restored bridge-layer rich Markdown auto-rendering to Feishu Schema 2.0 interactive cards for headings, fenced code blocks, Markdown tables, multi-item lists, and structured analysis, while keeping simple replies as text and allowing `format="text"` to force plain text.
- Converted Markdown tables into v2 card table elements and added generated-card delivery fallback to the original text reply when card construction or delivery fails before any card is sent.

## [1.7.6] - 2026-07-02

### Changed
- Changed default Feishu replies to send Markdown/text as normal copyable text messages; generated cards now require explicit `format="card"` or a raw `card` payload.

## [1.7.5] - 2026-06-29

### Added
- Added Codex exec action bridge support for `list_jobs`, `update_job`, `disable_job`, `delete_job`, and `upsert_job`, with stable `job_id` reporting so existing reminders can be modified instead of recreated.

## [1.7.4] - 2026-06-25

### Fixed
- Rejected unsupported `create_job.schedule` aliases such as `once`, `now`, `later`, and one-off timestamp forms during Codex exec action parsing, with a supported-format hint before job creation runs.
- Hardened the Codex exec action prompt so `create_job` uses recurring aliases or 5-field cron schedules only.

## [1.7.3] - 2026-06-22

### Fixed
- Treated Feishu `230011` withdrawn-message reply failures as non-retryable delivery skips, suppressing raw OpenAPI fallback and closing the active turn as no-reply instead of surfacing a misleading Codex delivery failure.

## [1.7.2] - 2026-06-20

### Added
- Added owner-only file permissions and best-effort 12-hour retention cleanup for Codex exec progress side-channel files under `.lark-progress/turn-*`.

## [1.7.1] - 2026-06-19

### Fixed
- Ensured Codex exec timeouts are handled by the exec delivery layer, with a visible English timeout reply, no fresh-session fallback after timeout, and a queue guardrail that leaves a reply buffer.

## [1.7.0] - 2026-06-18

### Removed
- Removed the built-in `create_github_issue` Codex exec action and `LARK_GITHUB_*` configuration surface from the core Lark bridge. GitHub issue creation should now be modeled as an explicitly configured `run_local_cli_tool` workflow when needed.

## [1.6.4] - 2026-06-18

### Added
- Added a bounded Codex exec progress side channel so long-running IM/doc-comment turns can emit validated milestone updates before the final reply, with token validation, identity-field rejection, low-signal filtering, rate/length/count limits, and safe fallback when progress setup is unavailable.

## [1.6.3] - 2026-06-18

### Changed
- Upgraded `@larksuite/channel` to `^0.2.0`, aligned the direct `@larksuiteoapi/node-sdk` dependency to `^1.67.0`, and raised the `protobufjs` override to `7.6.4` so root and wrapper dependency audits resolve without vulnerabilities.
- Treat user emoji reactions on tracked bot messages as normal interaction turns, interpreting `DONE`/`OK`/`THUMBSUP` with the reacted bot message context instead of classifying them as passive acknowledgements by emoji type alone.
- Show successful visible side-effect action results, such as created GitHub issue URLs, even when Codex exec also returns normal reply text; successful `save_memory` actions remain silent when a reply is already present.

## [1.6.2] - 2026-06-18

### Added
- Added an optional `create_github_issue` Codex exec action bridge with default-off configuration, repo policy checks, bounded `gh issue create` execution, audit logging, and same-turn IM/doc-comment result reporting.
- Routed real user emoji reactions on tracked bot replies into Codex as low-noise `reaction` turns so Codex can decide whether to return `[LARK_NO_REPLY]` or send a visible follow-up.

### Changed
- Prioritized quoted interactive-card context hydration through event/outbound cache, bot `messages/mget`, then optional user `messages/mget`, while keeping legacy SDK/raw fetches as compatibility fallbacks.
- Strengthened Codex exec prompts and delivery guards so chat/doc-comment final answers cannot imply post-reply background follow-up without a structured action, defer/no-reply marker, or scheduled job.

### Fixed
- Preserved bot self-reaction echo filtering while allowing user reactions such as `DONE` on bot replies to reach the runtime.
- Raised dependency overrides/locks for `form-data` and `hono` so the release audit gate no longer reports high-severity advisories.

## [1.6.1] - 2026-06-18

### Added
- Added recent Lark thread context rendering so prompts can include the nearby chat turns that led into the current message without duplicating quoted-message bodies.

### Changed
- Consolidated Lark message context schema and envelope rendering behind shared helpers used by quoted-message hydration, outbound cache context, and recent-thread context.
- Split memory enrichment, doc-comment inbound handling, and inbound turn preparation out of `LarkChannel` to keep channel orchestration boundaries focused.

## [1.6.0] - 2026-06-17

### Added
- Standardized hydrated quoted/referenced Lark message context as a `lark_message` envelope with role, source, identity, message ids, chat/thread metadata, timestamps, sender type, hydration status, and interactive-card metadata.
- Added compact `lark-cli` card text detection so `<card title="...">...</card>` hydration results are preserved as readable card text and marked with `raw_content_shape: card_text`; raw Feishu card JSON remains routed through the safe interactive-card text extractor and marked `feishu_card_json`.

### Changed
- Quoted Interactive Card prompt context now renders `interactive_card` consistently across outbound cache, SDK/raw Feishu API fetches, and optional `lark-cli` user fallback, while preserving existing explicit failure diagnostics and recovery hints.

## [1.5.20] - 2026-06-17

### Fixed
- Added a best-effort `lark-cli im +messages-mget --as user` fallback for quoted Interactive Card hydration when outbound cache and bot-identity SDK/raw fetches miss, covering P2P bot-card visibility gaps where user identity can still read the card.
- Added explicit `user_mget` diagnostics for user-identity fallback empty, unavailable, timeout, and error cases so quoted-card hydration failures remain actionable instead of silently falling back to placeholder context.

## [1.5.19] - 2026-06-17

### Fixed
- Fixed quoted bot-authored Interactive Card context when bot/user fetch identities diverge by caching plugin-sent card context on the returned `message_id`, hydrating quoted cards from that cache before OpenAPI fetches, and surfacing `fetch_identity`/`fetch_result` plus a Codex recovery hint when bot-identity fetch still cannot access the quoted card.

## [1.5.18] - 2026-06-17

### Fixed
- Changed quoted-card `messages/mget` hydration to match `lark-cli im +messages-mget`: `GET /open-apis/im/v1/messages/mget?card_msg_content_type=raw_card_content&message_ids=...`, avoiding the previous raw `POST` shape that returned 404 in runtime.

## [1.5.17] - 2026-06-17

### Fixed
- Fixed quoted Interactive Card hydration fallback for Feishu `messages/mget` responses that expose message content at the top-level `content` field, and surfaced safe `fetch_stage`/diagnostic metadata when quoted-message hydration still fails.

## [1.5.16] - 2026-06-17

### Added
- Added configurable retention cleanup for Codex exec resume-pointer records under `~/.codex/channels/lark/codex-sessions/`, with a 14-day default TTL, dry-run logging, active/recent/abnormal skips, empty-directory pruning, and cleanup metrics.

## [1.5.15] - 2026-06-17

### Fixed
- Hydrate quoted Lark messages as structured context with message id, type, status, recursive reply chain, depth/budget limits, deduplication, and explicit failure markers so quoted Interactive Card placeholders do not let memory context dominate the turn.

## [1.5.14] - 2026-06-16

### Changed
- Documented the doc-comment SDK decision: receive and selected-text context stay SDK-backed, while reply/create writes remain raw-only until SDK semantics preserve reply/comment ids and strict thread scope.
- Added transport policy smoke coverage for the doc-comment SDK decision.

## [1.5.13] - 2026-06-16

### Fixed
- Made `save-skill` smoke audit-log polling wait for the expected success audit line instead of returning as soon as the log file exists.

## [1.5.12] - 2026-06-16

### Fixed
- Updated the channel SDK migration document to reflect the shipped quoted-card `fetchMessageText` SDK/raw get/mget fallback path.
- Added doc smoke coverage to prevent stale quoted-card fallback migration wording from returning.

## [1.5.11] - 2026-06-16

### Changed
- Added script-friendly shared smoke-test fixtures under `scripts/test-helpers/` for MCP tool handler capture, noop memory, mock Lark client, mock transport, and private-chat channel setup.
- Migrated the tool-context and job-tool smoke tests to the shared fixtures while preserving their lightweight script style and behavior.

## [1.5.10] - 2026-06-16

### Changed
- Completed the #89 MCP tool-domain split by moving reply/defer/download, message mutation, memory write, and cronjob tool registrations into focused modules.
- Reduced `src/tools.ts` to registration orchestration while preserving root compatibility exports and public MCP tool schemas.

## [1.5.9] - 2026-06-16

### Changed
- Introduced a shared `ToolContext` for MCP tool registration dependencies, caller resolution, profile-distillation dispatch, transport resolution, and turn-satisfaction helpers.
- Split doc-comment and memory-transparency MCP tool registrations into focused domain modules while preserving public tool names, schemas, and behavior.

## [1.5.8] - 2026-06-15

### Changed
- Split `LarkTransport` internals into message, reaction, resource, doc-comment, and card-context modules while preserving the public transport facade.
- Generalized SDK fallback diagnostics and documented transport fallback/fail-closed policy for SDK-backed operations.

## [1.5.7] - 2026-06-15

### Changed
- Completed the remaining #90 inbound-boundary split by extracting legacy message normalization, inbound image download handling, and display-name resolution out of `LarkChannel` while keeping channel-level ack, queue, memory, and quoted-context orchestration unchanged.

## [1.5.6] - 2026-06-15

### Changed
- Extracted quoted parent/root context selection and best-effort fetch enrichment into a shared quoted-context loader used by both legacy and SDK message paths.

## [1.5.5] - 2026-06-15

### Changed
- Extracted Lark reaction routing into a shared router used by both legacy WebSocket events and SDK reaction events, keeping `LarkChannel` as the orchestration facade while preserving passive reaction behavior.

## [1.5.4] - 2026-06-15

### Changed
- Consolidated message text, mention, fetched-card normalization, and attachment parsing behind shared message-content helpers used by both inbound channel handling and Lark transport fetch paths.

## [1.5.3] - 2026-06-15

### Changed
- Documented MCP-tool versus Codex-exec Lark action parity and shared the tracked bot-message scope guard between MCP message mutations and Codex exec recall actions.

## [1.5.2] - 2026-06-15

### Fixed
- Restricted `edit_message` to tracked bot messages in the current chat/thread and aligned its mutation guard with `recall_message`.

## [1.5.1] - 2026-06-15

### Fixed
- Resynchronized the packaged `plugins/lark/src` runtime source with the workspace `src` source and added a test gate so future wrapper-source drift fails before release.

## [1.5.0] - 2026-06-15

### Added
- Added protected `recall_message` support for tracked bot messages, exposed through MCP tools and Codex exec structured actions with chat/thread scope checks and audit logging.
- Added transport support for SDK/raw message recall with raw OpenAPI fallback when SDK recall fails.

## [1.4.1] - 2026-06-15

### Fixed
- Added raw OpenAPI fallback and structured diagnostics when SDK outbound `send` fails, preventing SDK `Internal Error` responses from surfacing as failed Codex exec replies.

## [1.4.0] - 2026-06-15

### Added
- Added a unified `LarkTransport` boundary for SDK-first Lark IM send/edit/reaction/download/fetch operations, with raw OpenAPI access contained inside the transport fallback.
- Added transport smoke coverage for SDK sends, deterministic raw scheduler sends, edits, card updates, reactions, doc-comment writes, and quoted interactive-card fallback.

### Changed
- Production reply, edit, reaction, attachment download, doc-comment reply/create, Codex exec error reply, and fixed-message scheduler paths now call the transport boundary instead of scattered direct OpenAPI calls.
- SDK runtime now swaps the channel to an SDK-backed transport after startup while preserving `LARK_CHANNEL_RUNTIME=legacy` rollback.
- Quoted/root interactive-card context fetching now uses the same transport fallback for SDK and legacy paths, including cached `messages/mget` recovery when only `[Interactive Card]` or client-upgrade placeholders are available.
- Scheduler fixed-message delivery keeps the existing one-shot Feishu write semantics while routing through transport with deterministic `uuid`.

## [1.3.0] - 2026-06-15

### Added
- Added a live SDK channel runtime bridge that connects `@larksuite/channel` `message`, `comment`, and `reaction` events into the existing local Codex processing pipeline.
- Added SDK runtime smoke coverage with a fake SDK channel, covering live event registration, message delivery, doc-comment delivery, server-derived identity binding, attachment metadata, and passive reaction handling.

### Changed
- `LARK_CHANNEL_RUNTIME` now defaults to `sdk` for internal testing.
- `LARK_CHANNEL_RUNTIME=legacy` remains available as a rollback path to the pre-SDK WebSocket runtime.
- Updated SDK rollout documentation, README configuration tables, and `.env.example` for the SDK-default runtime.

## [1.2.0] - 2026-06-14

### Added
- Added the first SDK migration layer with `LARK_CHANNEL_RUNTIME=legacy|sdk`, defaulting to the existing legacy runtime while allowing SDK scaffold validation in dry-run mode.
- Added `@larksuite/channel` scaffold loading with stderr-only logging checks and live SDK startup fail-closed until rollout criteria are met.
- Added SDK dry-run parity adapters and smoke tests for server-derived identity binding, reserved terminal-id rejection, normalized message mapping, doc-comment identity envelopes, outbound reply/edit/reaction/defer mappings, and SDK rollout documentation.
- Added `npm run smoke:sdk` plus `docs/sdk-channel-rollout.md` covering SDK validation commands, rollback steps, workspace/marketplace/cache sync requirements, and criteria for making SDK the default or removing the legacy path.

### Changed
- Documented `LARK_CHANNEL_RUNTIME` in README and `.env.example`; `sdk` remains validation-only for 1.2.0 and real operation should keep `legacy` or leave the variable unset.

## [1.1.3] - 2026-06-14

### Added
- Added a parent-process Codex exec action bridge for `save_memory`, `create_job`, and `run_local_cli_tool`, so exec mode can safely invoke supported built-in Lark actions without exposing caller identity fields to model output.
- Added `npm run stop` / `scripts/stop.sh` to safely stop a matching plugin process or clear stale single-instance locks without killing unrelated processes.
- Added default-off Stage 2 profile distillation from recent episodes into tiered profiles, gated by minimum episode count, per-user cooldown, per-user locking, L1/L2 safety checks, and audit logging.

### Changed
- Default Codex exec working directory now uses an isolated channel workdir, with startup diagnostics for `.mcp.json` / profile recursion risk.
- Session-health nudges now prefer reported Codex exec token/context usage when JSONL exposes it, falling back to prompt-byte heuristics only when usage is unavailable.

### Fixed
- Exec-mode structured Lark actions now execute in the parent bridge with server-derived caller identity instead of being unavailable to `codex exec`.
- Interactive-card thread roots now keep `thread_id` / `omt_*` separate from root `om_*` message ids and can recover readable card content through `messages/mget` when event/parent context contains only client-upgrade placeholders.
- Episode filenames now avoid same-millisecond overwrites so profile distillation thresholds and episode history remain accurate.

## [1.1.2] - 2026-06-14

### Added
- `scripts/start.sh` now prefixes launcher and child-process stderr lines with local timestamps while keeping MCP stdout clean.
- Added a launcher smoke test to guard timestamped stderr output and stdout cleanliness.

## [1.1.1] - 2026-06-14

### Security
- Blocked the reserved `__terminal__` owner fallback while active Lark channel turns are in flight.
- Made `save_skill` owner-only with server-derived caller identity and audit logging because skills are global across users and chats.
- Stopped `run_local_cli_tool` from inheriting the plugin process environment by default; tool configs must now explicitly use `envAllowlist`, literal `env`, or opt-in `inheritEnv`.
- Updated the locked `tsx` / `esbuild` dependency set so `npm run audit:deps` passes again.

### Fixed
- Aligned README, AGENTS, `.env.example`, and MCP server instructions with the current tool list and config surface.
- Rejected invalid numeric configuration values at startup instead of silently falling back or accepting unsafe ranges.

## [1.1.0] - 2026-06-14

### Added
- Persistent acknowledgement reactions for Feishu doc-comment turns, including comment-event smoke coverage.
- Session health nudges for long-running Codex exec sessions, gated by idle queue/ack/turn state and owner-only notifications.
- `run_local_cli_tool` for allowlisted host-local CLI execution with server-derived caller identity, per-tool caller authorization, parameter allow/block filters, bounded output, secret redaction, and audit logging.

### Changed
- MCP server metadata now reads the version from package metadata, and release checks verify package, wrapper, plugin manifest, README badge, and changelog versions stay aligned.
- Repeated memory context injection is deduplicated per chat/thread scope, with invalidation after delivery failures so the next turn receives full context again.

### Fixed
- Local CLI tool lookup now uses own-property resolution and rejects the system-flush sentinel, avoiding accidental execution from synthetic memory-distillation turns.

## [1.0.12] - 2026-06-08

### Fixed
- Suppressed Feishu replies for synthetic auto-flush `flush-*` turns so exec failures no longer call `message.reply` with invalid open message ids.
- Added defensive `reply_to` validation and sanitized Feishu/Axios error logging to avoid leaking authorization headers while preserving Feishu diagnostic codes and log ids.

## [1.0.11] - 2026-06-08

### Changed
- Generated Feishu cards now use the `red` header theme, and LLM-facing guidance tells Codex to prefer plain text and use cards sparingly.
- README guidance now documents when to force `format='card'` versus keeping plain text.

## [1.0.10] - 2026-06-08

### Added
- Feishu doc-comment @bot events now route into Codex using synthetic `doc:<file_token>` chats, preserving selected text, parent comment, reply body, document title, caller identity, whitelist checks, and duplicate-event filtering.
- `reply_doc_comment` and `create_doc_comment` MCP tools for owner-scoped replies/new top-level comments in the triggering document, with strict `doc_token` binding against prompt-injected cross-document writes.
- Default `exec` delivery now posts Codex's final answer back to the triggering doc-comment thread instead of treating `doc:<file_token>` as a Feishu IM chat id.
- Smoke tests for doc-comment event routing, SDK payload shape, selected-text/reply degradation, identity binding, whitelist behavior, tool authorization, doc-token mismatches, empty content, and Feishu permission failures.

## [1.0.9] - 2026-06-08

### Added
- Quoted interactive card extraction now surfaces safe visible card text from parent/root messages, including titles, markdown/plain text, localized CardKit content, summaries, button labels, and `div.extra` accessories.
- Smoke tests covering quoted-card fallback, unsafe payload filtering, localized card text, Lark markdown tag sanitization, parent quote integration, and root-only quoted context.

### Fixed
- Malformed or unsupported interactive card payloads now fall back to `[Interactive Card]` instead of exposing raw JSON.
- Quoted-card extraction skips action payloads, callback values, URLs, raw IDs, confirmation payloads, and other machine-only fields while preserving user-visible labels.

## [1.0.8] - 2026-06-08

### Added
- Mechanical reply-obligation tracking for inbound Lark IM turns, with `reply`, `react`, `edit_message`, `download_attachment`, and `defer_reply` as turn satisfiers.
- Line-scoped `[LARK_DEFER]` / `[LARK_NO_REPLY]` parsing for exec-mode assistant text, ignoring code-block spoofing.
- `defer_reply` MCP tool for explicit no-reply/deferred turns with audit logging.
- Smoke tests covering normal replies, missing replies, explicit defers, code-block spoofing, notification fallback ambiguity, active-turn routing, and watchdog audit behavior.

### Fixed
- Omitted `reply_to` fallback now prefers the active queued turn, auto-fills only when exactly one pending turn matches, and rejects ambiguous notification-mode turns instead of replying to the wrong interleaved message.

## [1.0.7] - 2026-06-08

### Fixed
- Hardened ack reaction lifecycle tracking so revoke-before-set races delete late ack reactions instead of leaking them.
- Successful replies, reactions, and attachment downloads now satisfy the originating turn and revoke its ack reaction, including partial multi-message replies after the first visible bot response.
- Active ack reaction handles now survive inbound TTL cleanup so long-running turns can still revoke their Feishu reaction ids.
- Bot-sent message tracking now includes chat/thread metadata across reply and scheduler direct-send paths, improving reaction filtering for passive emoji feedback.

### Added
- Ack lifecycle smoke tests covering late set, create failure, revoke partial failure, stale/non-inbound gating, active-handle TTL/cap behavior, partial reply failure, and non-text satisfiers.

## [1.0.6] - 2026-06-08

### Fixed
- Hardened scheduled jobs against overlapping scheduler ticks, runtime/user-edit write races, stale missed-run replay, and permanent Feishu target errors.
- Prompt cronjob delivery failures now persist an explicit defer/no-reply signal, and permanent reply failures from cronjob turns can auto-pause the originating job.

### Changed
- Friendly `every Nm` / `every Nh` schedule aliases now reject empty, out-of-range, or non-dividing intervals with specific validation errors.

## [1.0.5] - 2026-06-08

### Added
- Daemon resource governance for PID/start-time locks, rotating debug/audit logs, inbox garbage collection, bounded caches, and episode pruning.
- Smoke tests covering lock reuse, live lock rejection, log rotation, inbox LRU cleanup, identity-session caps, and episode pruning.

### Changed
- Startup now schedules inbox and episode cleanup without blocking the Feishu WebSocket connection path.
- MCP server metadata version now matches the current package release.

## [1.0.4] - 2026-06-07

### Added
- Shared Feishu API retry/timeout wrapper with bounded exponential backoff.
- Config flags for Feishu API timeout/retry tuning and download byte/time limits.
- Dependency audit gate via `npm run audit:deps`.

### Changed
- Hot-path Feishu calls for replies, edits, reactions, attachment/image downloads, metadata lookups, and scheduler sends now use the shared retry wrapper.
- Attachment/image downloads stream to disk through a temp file with byte caps and cleanup on timeout or oversize failures.
- Patched transitive dependency versions are pinned with npm overrides so `npm run audit:deps` passes without downgrading the Lark SDK.
- Feishu message sends include idempotency `uuid` values, and timeout retries are disabled for non-idempotent writes/uploads.
- The marketplace wrapper package now carries the same dependency audit gate and patched overrides as the root package.
- npm dry-run packages now use explicit ignore files to avoid stale generated artifacts.
- Write-file-only SDK download fallbacks now require a preflight `content-length` before writing so byte caps are not bypassed.

## [1.0.3] - 2026-06-07

### Added
- `LARK_MAX_EPISODE_BYTES` to cap persisted episode file size.

### Changed
- Memory, quote, flush, cronjob, and L2 privacy-rule prompt inputs are escaped and wrapped as untrusted data.
- Same-user profile operations are serialized to avoid migration/write/delete races.

### Fixed
- Default Codex exec delivery now wraps Feishu display data, quotes, attachments, and current messages as escaped untrusted data.
- Cron job names are now treated as untrusted prompt data, and cron routing chat ids reject control characters.
- Direct public profile writes now apply the L1 privacy safety net and route sensitive spillover to the private tier.
- Direct public profile writes now also apply deterministic L2 always-private spillover.
- Episode persistence now respects the configured UTF-8 byte cap without splitting multi-byte characters.
- L2 privacy rule additions now reject empty, multiline, heading-like, over-broad, or oversized rules.

## [1.0.2] - 2026-06-06

### Fixed
- User emoji reactions on bot replies are now treated as passive feedback and ignored after filtering, preventing confusing "missing original message" follow-up replies.

## [1.0.1] - 2026-06-06

### Added
- Codex exec delivery now preserves multi-turn context by storing one Codex session id per Feishu `chat_id` / `thread_id` and resuming it with `codex exec resume` on later messages.
- `LARK_CODEX_EXEC_USE_SESSIONS` config flag, defaulting to `true`, to opt out of Codex session resume behavior when needed.
- Local Codex exec session mapping files under `~/.codex/channels/lark/codex-sessions/`.

### Changed
- Exec prompts now tell Codex that the turn may be part of a resumed session for the same Feishu chat/thread.
- `$lark:configure`, `.env.example`, and bilingual README docs now describe the exec session behavior.

### Fixed
- If a stored Codex session id is stale or missing, exec delivery retries once with a fresh Codex session and overwrites the stored mapping.

## [1.0.0] - 2026-06-06

### Added
- Initial public release of Codex Lark Plugin.
- Feishu/Lark WebSocket channel integration for receiving direct messages, group @mentions, rich messages, attachments, and reactions.
- Codex reply tooling for text, cards, message edits, emoji reactions, image uploads, file uploads, and attachment downloads.
- Local memory system with conversation buffer, episodic markdown memories, tiered public/private user profiles, privacy rules, memory transparency, and audit logging.
- Scheduled jobs with cron expressions, friendly schedule aliases, crash recovery, owner-scoped updates, and chat-aware visibility filtering.
- One-shot `codex exec` delivery mode for running Codex from a persistent Lark bridge process.
- Codex plugin metadata, MCP configuration, Lark skills, bilingual README documentation, and GitHub publishing guidance.

[Unreleased]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.5...HEAD
[2.12.5]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.4...v2.12.5
[2.12.4]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.3...v2.12.4
[2.12.3]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.2...v2.12.3
[2.12.2]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.1...v2.12.2
[2.12.1]: https://github.com/IS908/codex-lark-plugin/compare/v2.12.0...v2.12.1
[2.12.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.11.1...v2.12.0
[2.11.1]: https://github.com/IS908/codex-lark-plugin/compare/v2.11.0...v2.11.1
[2.11.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.9.0...v2.10.0
[2.9.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.8.2...v2.9.0
[2.8.2]: https://github.com/IS908/codex-lark-plugin/compare/v2.8.1...v2.8.2
[2.8.1]: https://github.com/IS908/codex-lark-plugin/compare/v2.8.0...v2.8.1
[2.8.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.6.0...v2.7.0
[2.6.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.2.2...v2.3.0
[2.2.2]: https://github.com/IS908/codex-lark-plugin/compare/v2.2.1...v2.2.2
[2.2.1]: https://github.com/IS908/codex-lark-plugin/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/IS908/codex-lark-plugin/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.21.4...v2.0.0
[1.21.4]: https://github.com/IS908/codex-lark-plugin/compare/v1.21.3...v1.21.4
[1.21.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.21.2...v1.21.3
[1.21.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.21.1...v1.21.2
[1.7.4]: https://github.com/IS908/codex-lark-plugin/compare/v1.7.3...v1.7.4
[1.7.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/IS908/codex-lark-plugin/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.6.4...v1.7.0
[1.6.4]: https://github.com/IS908/codex-lark-plugin/compare/v1.6.3...v1.6.4
[1.6.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.6.2...v1.6.3
[1.6.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/IS908/codex-lark-plugin/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.20...v1.6.0
[1.5.20]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.19...v1.5.20
[1.5.19]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.18...v1.5.19
[1.5.18]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.17...v1.5.18
[1.5.17]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.16...v1.5.17
[1.5.16]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.15...v1.5.16
[1.5.15]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.14...v1.5.15
[1.5.14]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.13...v1.5.14
[1.5.13]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.12...v1.5.13
[1.5.12]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.11...v1.5.12
[1.5.11]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.10...v1.5.11
[1.5.10]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.9...v1.5.10
[1.5.9]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.8...v1.5.9
[1.5.8]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.7...v1.5.8
[1.5.7]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.6...v1.5.7
[1.5.6]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.5...v1.5.6
[1.5.5]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.4...v1.5.5
[1.5.4]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.3...v1.5.4
[1.5.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.2...v1.5.3
[1.5.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/IS908/codex-lark-plugin/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/IS908/codex-lark-plugin/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.1.3...v1.2.0
[1.1.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/IS908/codex-lark-plugin/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.12...v1.1.0
[1.0.12]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.11...v1.0.12
[1.0.11]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.10...v1.0.11
[1.0.10]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.9...v1.0.10
[1.0.9]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.8...v1.0.9
[1.0.8]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.7...v1.0.8
[1.0.7]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.6...v1.0.7
[1.0.6]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/IS908/codex-lark-plugin/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/IS908/codex-lark-plugin/releases/tag/v1.0.1
[1.0.0]: https://github.com/IS908/codex-lark-plugin/releases/tag/v1.0.0
