#!/usr/bin/env bash
set -euo pipefail

export LARK_APP_ID="${LARK_APP_ID:-cli_test_app_id}"
export LARK_APP_SECRET="${LARK_APP_SECRET:-test_app_secret}"

echo "=== TypeScript typecheck ==="
npx tsc --noEmit
echo "PASS"

echo ""
echo "=== Runtime version checks ==="
node --import tsx scripts/runtime-version-smoke.ts

echo ""
echo "=== Workspace storage inventory checks ==="
node --import tsx scripts/workspace-storage-smoke.ts
node --import tsx scripts/workspace-cleanup-ledger-smoke.ts
node --import tsx scripts/workspace-cleanup-claims-smoke.ts
node --import tsx scripts/workspace-cleanup-files-smoke.ts
node --import tsx scripts/workspace-cleanup-recovery-smoke.ts
node --import tsx scripts/workspace-cleanup-startup-smoke.ts
node --import tsx scripts/workspace-cleanup-evidence-smoke.ts
node --import tsx scripts/workspace-cleanup-preview-smoke.ts

node --import tsx scripts/workspace-projects-smoke.ts
node --import tsx scripts/workspace-git-snapshot-smoke.ts
node --import tsx scripts/workspace-dependency-input-smoke.ts
node --import tsx scripts/workspace-dependency-cache-smoke.ts
node --import tsx scripts/workspace-dependency-archive-smoke.ts
node --import tsx scripts/workspace-dependency-registry-smoke.ts
node --import tsx scripts/workspace-dependency-publication-smoke.ts
node --import tsx scripts/workspace-dependency-toolchain-smoke.ts
node --import tsx scripts/workspace-dependency-mount-policy-smoke.ts
node --import tsx scripts/workspace-dependency-launch-smoke.ts
node --import tsx scripts/workspace-foreground-smoke.ts
node --import tsx scripts/workspace-cron-smoke.ts
node --import tsx scripts/workspace-continuation-smoke.ts

echo '=== Managed workspace storage checks ==='
node --import tsx scripts/process-identity-smoke.ts
node --import tsx scripts/managed-workspace-storage-smoke.ts
node --import tsx scripts/managed-workspace-repository-smoke.ts
node --import tsx scripts/workspace-git-replay-smoke.ts
node --import tsx scripts/managed-workspace-artifact-smoke.ts

echo ""
echo "=== Continuation domain checks ==="
node --import tsx scripts/continuation-domain-smoke.ts

echo ""
echo "=== Durable run domain checks ==="
node --import tsx scripts/durable-run-domain-smoke.ts

echo ""
echo "=== Durable run worker checks ==="
node --import tsx scripts/durable-run-worker-smoke.ts

echo ""
echo "=== Durable run SQLite repository checks ==="
node --import tsx scripts/durable-run-repository-smoke.ts

echo ""
echo "=== Durable run SQLite migration checks ==="
node --import tsx scripts/durable-run-migration-smoke.ts

echo ""
echo "=== Continuation recovery policy unit checks ==="
node --import tsx scripts/continuation-recovery-policy-smoke.ts

echo ""
echo "=== Continuation working-directory checks ==="
node --import tsx scripts/continuation-working-directory-smoke.ts

echo ""
echo "=== Continuation repository checks ==="
node --import tsx scripts/continuation-repository-smoke.ts

echo ""
echo "=== Continuation durable storage cutover checks ==="
node --import tsx scripts/continuation-durable-cutover-smoke.ts

echo ""
echo "=== Continuation local CLI invoker checks ==="
node --import tsx scripts/continuation-local-cli-invoker-smoke.ts

echo ""
echo "=== Continuation Codex runner checks ==="
node --import tsx scripts/continuation-codex-runner-smoke.ts

echo ""
echo "=== Continuation worker checks ==="
node --import tsx scripts/continuation-worker-smoke.ts

echo ""
echo "=== Continuation action checks ==="
node --import tsx scripts/continuation-action-smoke.ts

echo ""
echo "=== Continuation command checks ==="
node --import tsx scripts/continuation-command-smoke.ts

echo ""
echo "=== Continuation delivery checks ==="
node --import tsx scripts/continuation-delivery-smoke.ts

echo ""
echo "=== Continuation runtime checks ==="
node --import tsx scripts/continuation-runtime-smoke.ts

echo ""
echo "=== Continuation restart process checks ==="
node --import tsx scripts/continuation-restart-process-smoke.ts

echo ""
echo "=== Codex adapter checks ==="
node scripts/codex-adapter-smoke.js
echo "PASS"

echo ""
echo "=== Dependency security checks ==="
node --import tsx scripts/dependency-security-smoke.ts

echo ""
echo "=== Dependency upgrade policy checks ==="
node --import tsx scripts/dependency-upgrade-policy-smoke.ts

echo ""
echo "=== Skill mirror sync checks ==="
node --import tsx scripts/skill-mirror-sync-smoke.ts

echo ""
echo "=== Startup documentation checks ==="
node --import tsx scripts/startup-doc-smoke.ts

echo ""
echo "=== Config validation checks ==="
node --import tsx scripts/config-validation-smoke.ts

echo ""
echo "=== Configure doctor checks ==="
node --import tsx scripts/configure-doctor-smoke.ts

echo ""
echo "=== Config surface sync checks ==="
node --import tsx scripts/config-surface-sync-smoke.ts
node --import tsx scripts/generate-config-artifacts.ts --check

echo ""
echo "=== Codex exec config safety checks ==="
node --import tsx scripts/codex-exec-config-smoke.ts

echo ""
echo "=== Run trace query checks ==="
node --import tsx scripts/run-trace-query-smoke.ts

echo ""
echo "=== Release version checks ==="
npm run --silent check:release-version
echo "PASS"

echo ""
echo "=== Plugin runtime bundle sync checks ==="
npm run --silent check:runtime-bundle-sync
echo "PASS"

echo ""
echo "=== Architecture guardrail checks ==="
npm run --silent check:architecture
echo "PASS"

echo ""
echo "=== Runtime bundle build ==="
npm run --silent build
echo "PASS"

echo ""
echo "=== Dry-run (module loading) ==="
npm run --silent start -- --dry-run 1>/tmp/lark-test-stdout.txt 2>/tmp/lark-test-stderr.txt
echo "PASS"

echo ""
echo "=== Dry-run without Lark credentials checks ==="
node --import tsx scripts/dry-run-no-credentials-smoke.ts

echo ""
echo "=== Startup dependency install guard ==="
node --import tsx scripts/startup-no-install-smoke.ts

echo ""
echo "=== Plugin runtime package checks ==="
node --import tsx scripts/plugin-runtime-package-smoke.ts

echo ""
echo "=== MCP stdout clean ==="
if [ -s /tmp/lark-test-stdout.txt ]; then
  echo "FAIL: stdout is not empty"
  cat /tmp/lark-test-stdout.txt
  exit 1
fi
echo "PASS"

echo ""
echo "=== SDK channel scaffold checks ==="
node --import tsx scripts/sdk-channel-scaffold-smoke.ts

echo ""
echo "=== Start launcher timestamp checks ==="
node --import tsx scripts/start-sh-smoke.ts

echo ""
echo "=== Stop launcher checks ==="
node --import tsx scripts/stop-sh-smoke.ts

echo ""
echo "=== SDK constructors have stderr logger ==="
# Dry-run cannot catch every SDK construction path. The default SDK logger
# writes to stdout and would corrupt MCP JSON-RPC framing, so statically check
# that SDK constructors/factories include a `logger:` option.
node --import tsx scripts/check-sdk-loggers.ts
echo "PASS"

echo ""
echo "=== Card builder unit checks ==="
node --import tsx scripts/card-smoke.ts

echo ""
echo "=== Outbound native mention checks ==="
node --import tsx scripts/outbound-mention-smoke.ts

echo ""
echo "=== Quoted interactive card unit checks ==="
node --import tsx scripts/quoted-card-smoke.ts

echo ""
echo "=== Lark message context renderer checks ==="
node --import tsx scripts/lark-message-context-smoke.ts

echo ""
echo "=== Recent thread context checks ==="
node --import tsx scripts/recent-thread-context-smoke.ts

echo ""
echo "=== Inbound turn pipeline checks ==="
node --import tsx scripts/inbound-turn-pipeline-smoke.ts

echo ""
echo "=== Quoted context loader unit checks ==="
node --import tsx scripts/quoted-context-loader-smoke.ts

echo ""
echo "=== Message content parser unit checks ==="
node --import tsx scripts/message-content-smoke.ts

echo ""
echo "=== Display name resolver unit checks ==="
node --import tsx scripts/display-name-resolver-smoke.ts

echo ""
echo "=== Comment event unit checks ==="
node --import tsx scripts/comment-event-smoke.ts

echo ""
echo "=== Memory context dedup unit checks ==="
node --import tsx scripts/memory-context-dedup-smoke.ts

echo ""
echo "=== Memory enricher unit checks ==="
node --import tsx scripts/memory-enricher-smoke.ts

echo ""
echo "=== Conversation buffer unit checks ==="
node --import tsx scripts/conversation-buffer-smoke.ts

echo ""
echo "=== Doc comment tool unit checks ==="
node --import tsx scripts/reply-doc-comment-smoke.ts

echo ""
echo "=== Tool context/domain unit checks ==="
node --import tsx scripts/test-helpers-smoke.ts
node --import tsx scripts/tool-context-smoke.ts

echo ""
echo "=== Tool domain export unit checks ==="
node --import tsx scripts/tool-domain-exports-smoke.ts

echo ""
echo "=== Job store unit checks ==="
node --import tsx scripts/job-smoke.ts

echo ""
echo "=== Cron durable-run admission checks ==="
node --import tsx scripts/cron-run-admission-smoke.ts
node --import tsx scripts/cron-message-origin-store-smoke.ts
node --import tsx scripts/cron-control-service-smoke.ts
node --import tsx scripts/cron-inbound-command-smoke.ts

echo ""
echo "=== Job tool unit checks ==="
node --import tsx scripts/job-tools-smoke.ts

echo ""
echo "=== Job lifecycle parity checks ==="
node --import tsx scripts/job-lifecycle-parity-smoke.ts

echo ""
echo "=== Save skill tool unit checks ==="
node --import tsx scripts/save-skill-smoke.ts

echo ""
echo "=== Local CLI tool unit checks ==="
node --import tsx scripts/local-cli-tools-smoke.ts

echo ""
echo "=== Runtime access-control unit checks ==="
node --import tsx scripts/access-control-smoke.ts

echo ""
echo "=== Reply raw-card unit checks ==="
node --import tsx scripts/reply-card-smoke.ts

echo ""
echo "=== Recall message unit checks ==="
node --import tsx scripts/recall-message-smoke.ts

echo ""
echo "=== Identity session unit checks ==="
node --import tsx scripts/identity-smoke.ts

echo ""
echo "=== SDK identity bridge checks ==="
node --import tsx scripts/sdk-identity-smoke.ts

echo ""
echo "=== SDK message parity checks ==="
node --import tsx scripts/sdk-message-parity-smoke.ts

echo ""
echo "=== SDK outbound parity checks ==="
node --import tsx scripts/sdk-outbound-parity-smoke.ts

echo ""
echo "=== Lark transport boundary checks ==="
node --import tsx scripts/lark-transport-smoke.ts

echo ""
echo "=== Lark user message fetch checks ==="
node --import tsx scripts/lark-user-message-fetch-smoke.ts

echo ""
echo "=== Lark transport diagnostics checks ==="
node --import tsx scripts/lark-transport-diagnostics-smoke.ts

echo ""
echo "=== SDK runtime adapter checks ==="
node --import tsx scripts/sdk-runtime-smoke.ts

echo ""
echo "=== SDK runtime retry checks ==="
node --import tsx scripts/sdk-runtime-retry-smoke.ts

echo ""
echo "=== SDK rollout docs checks ==="
node --import tsx scripts/sdk-rollout-doc-smoke.ts

echo ""
echo "=== Transition compatibility docs checks ==="
node --import tsx scripts/transition-compatibility-doc-smoke.ts

echo ""
echo "=== Resource governance unit checks ==="
node --import tsx scripts/resource-governance-smoke.ts

echo ""
echo "=== Message queue unit checks ==="
node --import tsx scripts/message-queue-smoke.ts

echo ""
echo "=== Codex exec delivery unit checks ==="
node --import tsx scripts/codex-exec-delivery-smoke.ts

echo ""
echo "=== Codex exec metrics unit checks ==="
node --import tsx scripts/codex-exec-metrics-smoke.ts

echo ""
echo "=== Codex model command unit checks ==="
node --import tsx scripts/codex-model-command-smoke.ts

echo ""
echo "=== Codex exec tool trace unit checks ==="
node --import tsx scripts/codex-exec-trace-smoke.ts

echo ""
echo "=== Codex exec progress retention checks ==="
node --import tsx scripts/codex-exec-progress-smoke.ts

echo ""
echo "=== Codex exec action side-channel checks ==="
node --import tsx scripts/codex-exec-action-channel-smoke.ts

echo ""
echo "=== Codex exec session store unit checks ==="
node --import tsx scripts/codex-session-store-smoke.ts

echo ""
echo "=== Codex exec action bridge unit checks ==="
node --import tsx scripts/codex-exec-actions-smoke.ts

echo ""
echo "=== Session health unit checks ==="
node --import tsx scripts/session-health-smoke.ts

echo ""
echo "=== Reply obligation unit checks ==="
node --import tsx scripts/turn-obligation-smoke.ts

echo ""
echo "=== Feishu retry unit checks ==="
node --import tsx scripts/feishu-retry-smoke.ts

echo ""
echo "=== Safe logging unit checks ==="
node --import tsx scripts/safe-log-smoke.ts

echo ""
echo "=== Scheduler unit checks ==="
node --import tsx scripts/scheduler-smoke.ts

echo ""
echo "=== Cron compatibility checks ==="
node --import tsx scripts/cron-compatibility-smoke.ts

echo ""
echo "=== Cron durable workload checks ==="
node --import tsx scripts/cron-workload-smoke.ts
node --import tsx scripts/cron-prompt-fidelity-smoke.ts

echo ""
echo "=== Cron durable delivery and runtime checks ==="
node --import tsx scripts/cron-delivery-smoke.ts
node --import tsx scripts/cron-image-smoke.ts
node --import tsx scripts/durable-run-runtime-smoke.ts

echo ""
echo "=== Cron durable restart and capacity checks ==="
node --import tsx scripts/cron-durable-restart-smoke.ts
node --import tsx scripts/durable-run-capacity-smoke.ts

echo ""
echo "=== Privacy rules unit checks ==="
node --import tsx scripts/privacy-rules-smoke.ts

echo ""
echo "=== Prompt hardening unit checks ==="
node --import tsx scripts/prompt-hardening-smoke.ts

echo ""
echo "=== Profile tiering unit checks ==="
node --import tsx scripts/profile-tier-smoke.ts

echo ""
echo "=== Profile distillation unit checks ==="
node --import tsx scripts/profile-distillation-smoke.ts

echo ""
echo "=== Transparency unit checks ==="
node --import tsx scripts/transparency-smoke.ts

echo ""
echo "=== Mention resolver unit checks ==="
node --import tsx scripts/mention-resolver-smoke.ts

echo ""
echo "=== Reply thread-routing unit checks ==="
node --import tsx scripts/reply-thread-smoke.ts

echo ""
echo "=== Ack reaction lifecycle unit checks ==="
node --import tsx scripts/ack-reaction-smoke.ts

echo ""
echo "=== Reaction event unit checks ==="
node --import tsx scripts/reaction-event-smoke.ts

echo ""
echo "=== Reaction router unit checks ==="
node --import tsx scripts/reaction-router-smoke.ts

echo ""
echo "=== Download attachment unit checks ==="
node --import tsx scripts/download-attachment-smoke.ts

echo ""
echo "=== Inbound attachment downloader unit checks ==="
node --import tsx scripts/inbound-attachment-downloader-smoke.ts

echo ""
echo "=== Auto-flush caller binding unit checks ==="
node --import tsx scripts/auto-flush-smoke.ts

echo ""
echo "All tests passed."
