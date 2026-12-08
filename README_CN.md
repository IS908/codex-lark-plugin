# Codex Lark Plugin

[![docs](https://img.shields.io/badge/docs-English-blue)](README.md)
[![version](https://img.shields.io/badge/version-2.23.0-informational)](CHANGELOG.md)
[![node](https://img.shields.io/badge/node-%3E%3D24.15.0-339933?logo=node.js&logoColor=white)](package.json)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

通过飞书（Lark）与 Codex 实时聊天。本地文件记忆、定时任务、富媒体支持。

---

## 工作原理

```
飞书用户 ──> 飞书开放平台 ──WebSocket──> codex-lark-plugin (MCP Server) ──> Codex
                                                  <── 回复 / 编辑 / 表情 ──<
```

本插件以 MCP Server 形式运行在 Codex 内部。通过 WebSocket 连接飞书开放平台（无需公网回调地址），接收消息后注入记忆上下文，转发给 Codex 处理。Codex 通过内置 MCP 工具进行回复、编辑、加表情、下载附件、回复文档评论，以及管理记忆与定时任务。lark-cli 的各项技能负责处理更广泛的飞书 API 操作（日历、文档、表格、任务、通讯录等）。

---

## 功能特性

### 消息接收

- 私聊消息和群聊 @机器人 消息
- 飞书文档评论 @机器人 事件会携带选中文本、父评论、回复正文和文档标题上下文进入 Codex
- 富文本、图片、文件、音视频等多种消息类型
- **Codex 会话连续性**：exec delivery 会为每个飞书 chat/thread 保存并恢复一个 Codex session，多轮对话可以复用 Codex 原生 session 上下文
- 引用回复自动合并上下文，并可读取被引用交互卡片中的可见文本
- 附件下载到本地收件箱
- 用户对 bot 消息添加的 emoji reaction 会作为正常交互 turn 送入 Codex，并携带被 reaction 的 bot 消息上下文；模型可继续流程、重试、追问、回复，或返回 `[LARK_NO_REPLY]`

### 消息回复

- 文字、图片（不超过 10 MB）、文件（不超过 30 MB）
- 较长的 Lark/Feishu 回复会默认倾向使用轻量 Markdown 结构来提升可扫读性；短回复、代码、日志、JSON、diff、命令输出、action block 和用户显式指定的格式保持不变
- **卡片渲染**：简单回复保持可复制文本；包含标题、代码块、Markdown 表格、多项列表或结构化段落的富 Markdown 会自动渲染为 body-only 飞书 Schema 2.0 交互式卡片，默认不生成 header/template。传 `format='text'` 可强制纯文本，`format='card'` 可强制生成卡片，也支持 raw `card` payload。生成卡片时可选 `footer` 底部小字脚注；Codex exec 生成的卡片回复可自动追加紧凑运行指标 footer
- **原生出站 @mention**：普通文本回复、自动生成的 Schema 2.0 卡片和 Cron prompt 报告中的 `@显示名`，只有在 `im:chat:readonly` 将该名称唯一解析为当前会话成员时才会转成真正的飞书 @。未知/重名、邮箱、行内/围栏代码以及成员查询失败都会保留原文；raw 卡片和消息 payload 不做改写。
- 编辑已发送的消息
- 回复已有飞书文档评论线程，或在当前文档中新建顶级评论
- 文档评论 @bot 事件会收到可配置的持久 emoji 确认回应（默认 `THUMBSUP`）
- 表情回复
- 长文本自动按段落、换行、空格分段发送

### 记忆系统

- 三层架构：Buffer（短期）/ 情景记忆（中期）/ 语义记忆（长期）
- 自动蒸馏：对话静默超时后自动触发摘要；系统触发的 flush turn 是后台行为，exec 失败只记日志，不会作为可见飞书回复发送
- 可选阶段 2：从近期 episode 提取用户画像，默认关闭，并受最小 episode 数、按用户冷却、L1/L2 安全网和审计日志约束
- 本地 markdown 文件存储，路径 `~/.codex/channels/lark/memories/`
- 用户 profile 分层存储（v0.10.0+）：`public.md`（@mention 可见）/ `private.md`（当前用户的私聊和日常群聊回合可用于个性化）

### 隐私与安全（v0.9.0+）

- **服务端派生的调用者身份**：敏感工具（`save_memory` / `save_skill` / `create_job` / `list_jobs` / `get_job` / `update_job` / `delete_job` / `what_do_you_know` / `forget_memory` / `run_local_cli_tool` / `manage_access_control`）从飞书事件流派生调用者身份，不信任工具参数——社工提示无法假冒他人操作
- **文档评论绑定**：文档评论工具只能在 `doc:<file_token>` 触发的 turn 中调用，必须携带当前 `thread_id`，并会拒绝 prompt 注入造成的 `doc_token` 不匹配，避免把评论发到其他文档
- **记忆透明度（v0.11.0+）**：`what_do_you_know` 列出 bot 记住了调用者的哪些信息（按当前 chat 可见性过滤）；`forget_memory` 按 hash 删除特定条目，可选 `promote_to_rule` 把删除动作沉淀为 `privacy-rules.md` 中的规则——**自学习闭环**让误判随使用递减
- **追加式审计日志（v0.11.0+）**：`~/.codex/channels/lark/logs/audit.log` 以紧凑文本行记录每次敏感工具调用（时间 / log id / `audit` / 工具名 / 结果 / 调用者 / 脱敏参数），运营者可事后回溯查看本机上发生了什么
- **终端技能默认脱敏（v0.11.0+）**：`$lark:jobs` 默认不展示 prompt 正文，需显式要求 verbose；破坏性操作需交互确认
- **分层 profile 记忆（v0.10.0+）**：每个用户的 profile 拆成 `public.md` 和 `private.md`。私聊和日常群聊会注入当前发言者自己的 public+private profile 以支持个性化；群内宽泛的记忆/画像查询及他人 @mention 查询只使用 public。群聊 Codex session 同时绑定可见性模式和发言者身份，群成员不能续接他人的 private 上下文
- **L1/L2/L3 分类体系**（v0.10.0+）：硬编码的 regex + 关键词规则拦截手机/凭据/敏感中文词。邮箱**不在** L1——本插件定位为**工作 IM 场景**，工作邮箱常通过签名和通讯录公开；个人使用的部署可以在自己的 `privacy-rules.md` 里加一条 "Always private" 规则专门归类邮箱。用户可编辑的 `privacy-rules.md` 处理个人和组织特有场景；LLM 处理灰色地带。`parseTieredProfile` 在 LLM 分类之上加 L1 兜底——误判为 public 的凭据被强制归 private
- **老版本 profile 迁移尊重 L2 规则（v0.11.1+）**：操作者在升级前（或同步）编辑 `privacy-rules.md`，`## Always private` 段的短语会以 case-insensitive 子串方式在迁移时生效——组织内项目代号、客户名、人名提及等 L1 无法覆盖的内容会被直接分到 `private.md`
- **记忆硬化**：public profile 写入会在服务端经过 L1 和 deterministic L2 always-private 规则检查，敏感 spillover 会转写到 `private.md`；同一用户的 profile 操作串行化；已存记忆、引用、flush buffer、cron prompt、Codex exec prompt、L2 规则在 prompt 中都以 untrusted data 包裹；episode 文件受 `LARK_MAX_EPISODE_BYTES` 限制
- **对话式定时任务控制**：生成的 Cron 报告持久记录来源消息与精确 Job/Run 实例，卡片只展示精简来源标记，不再显示管理按钮；引用结果或在对应话题中回复，即可查看、暂停、修改或重跑精确映射的任务。过期映射会被拒绝，无法唯一定位时只展示精简候选而不猜测
- **`list_jobs` 可见性过滤**：群聊里只能看到 `target_chat_id` 匹配本群的精简 job 元数据；私聊里只能看到自己建的 job。prompt/content 仅通过显式且经过可见性校验的 `get_job` 详情操作返回
- **仅 owner 可改**：`update_job` / `delete_job` 要求 `caller == created_by`
- **CronJob 身份隔离**：每次 cronjob 触发使用独立 `thread_id`，不会和同一 chat 的真人消息串线
- **终端回退**：`$lark:jobs` 等终端技能仅在没有活跃 Lark channel turn 时，通过保留的 `__terminal__` chat id 回退到 `LARK_OWNER_OPEN_ID`

### 定时任务（CronJob）

- **两种任务类型**：`message` 不运行 Codex，直接提交固定内容；`prompt` 运行只负责生成结果的 `codex exec`。两者都会先把输出事务化写入 durable outbox，再投递到飞书。
- 在 `prompt` 任务中要求 PNG 或 JPEG 图表即可；可写的普通 Cron 不用启用托管工作区也能登记最多三张图片，每张不超过 5 MiB。报告确认送达后，原生图片会回复到该报告的话题。文字报告不代表图片已送达，投递队列分别记录每张图片的回执。24 小时内未投递的图片会过期。只读模式不开放图片登记。
- Prompt job 失败时会包含结构化 run 诊断：run 元数据、可观测阶段耗时、仅用于诊断的 progress，以及可用时脱敏后的 `codex exec` stdout/stderr tail
- 标准 cron 表达式 + 简化别名（`every 30m`、`daily at 09:00`、`weekdays at 17:00`）
- 通过飞书聊天或 `$lark:jobs` skill 创建和管理任务
- 引用机器人生成的 cronjob 报告，或在其话题中回复，即可通过对话查看、暂停、修改或重跑；exec bridge 会派生可信的原 job id 并复用持久化任务定义。仅任务创建者可修改或触发重跑，手动重跑不会改变未来调度时间或暂停状态
- 崩溃恢复只补入最近一次错过的 occurrence。执行开始前的中断可安全恢复；Codex 已启动后的 prompt 中断会标记为 outcome-unknown 并阻塞，不会盲目重跑。
- 任务定义和 schedule cursor 仍以 JSON 文件存储在 `~/.codex/channels/lark/jobs/`；Run、Attempt、lease 和 delivery outbox 状态存储在 `~/.codex/channels/lark/runtime/continuations/jobs.sqlite`，JSON runtime 字段仅作为兼容投影。
- 执行重试与投递重试相互独立。飞书投递失败不会重新生成报告，发送结果不明确时不会盲目重发，永久目标错误只会自动暂停匹配同一 Job 定义 revision 的任务。
- `LARK_CONTINUATION_ENABLED=false` 只关闭 Async Task，不关闭共享 worker 上的 Cron workload。共享 SQLite 初始化失败时 Cron 会 fail-closed，不会回退到已删除的 Scheduler 执行器。

### 持久化后台续跑（Continuation）

- 当前台私聊、群聊或文档评论明确要求后台执行、持续监控、等待结果或完成后通知时，Codex 可以提交一个结构化 `create_continuation_job` exec action；普通任务和仅仅较重的任务默认看不到该 action，用户会立即收到包含持久化 Job ID 的确认消息
- Job、attempt、checkpoint、lease 和多事件投递 outbox 事务化存储在 `~/.codex/channels/lark/runtime/continuations/jobs.sqlite`，托管 artifact 存储在同级 `artifacts/` 目录
- 每个 Job 使用独立 Codex execution session；前台 session 只记录来源，续跑 session 失效时会安全替换，不会改动原聊天 session
- `/task list|status|cancel|retry|retain|delete` 绕过 Codex 直接执行；list 支持 `--status` 过滤，creator 和 owner 可切换 `retain` 以跳过自动清理。retry 会创建新 Job ID，可重试 partial/blocked/failed/cancelled 任务
- 父进程根据已认证 sender 自动派生权限 profile：owner 和当前 `allowed_user_ids` 成员自动使用 `trusted_personal_workspace`，获得全盘读取、网络及信任模式下的外部操作能力；其他被允许接入的用户保持 `bounded`。bounded profile 固定 `approval_policy=never`、关闭 sandbox 网络、忽略用户 Codex config，不能发送消息、创建嵌套任务或执行源码发布。每次 trusted attempt 都会重验身份，并强制按 Job/attempt ID 写入脱敏命令 trace。插件不提供 continuation MCP tool。Codex 标准文件和 shell 工具不写入 `required_tools`；父进程宿主工具仍受精确名称、caller/config 和不盲目重放账本保护
- 每个成功提交的 `continue` attempt 都会排入一条有界、事实型过程消息，事件键为 `progress:<attempt_id>`；终态使用保留键 `terminal`，优先投递并取代仍可确认未发送的旧过程事件。`/task status ID` 会展示各事件状态、attempt ID、重试次数和有界错误
- 每个 IM 投递事件都在 Feishu 一小时去重窗口内复用稳定 UUID；文档评论遇到模糊发送结果时按唯一事件 marker 执行有界回读。无法确认的投递进入 `delivery_unknown`，不会盲目重发

### 可靠性

- 每个会话独立消息队列，同一会话按序处理
- Feishu API 热路径使用统一 retry/timeout wrapper：发送、编辑、reaction、元数据读取、下载都会受控重试
- 附件/图片下载直接流式写盘，并有可配置大小上限和超时
- 依赖审计入口：`npm run audit:deps`
- 单实例锁，防止重复启动。混合版本升级期间，如果要修改 `LARK_APP_ID`，必须先停止所有旧版
  plugin 进程；新 runtime 可以保留当前 app 及已运行的同一系统用户 legacy 锁名，但无法预知
  之后才以另一个 app ID 启动的旧版进程。
- 发送者/群聊白名单过滤（两个列表同时配置时为 OR 关系）
- 定时任务 durable 崩溃恢复（只补最近一次错过的 occurrence，并分别恢复执行与投递）

---

## 快速开始

### 第 1 步：创建飞书机器人

1. 前往[飞书开放平台](https://open.feishu.cn/)创建自建应用
2. 启用「机器人」能力
3. 添加以下权限：`im:message.p2p_msg:readonly`、`im:message.group_at_msg:readonly`、`im:message:send_as_bot`、`im:resource`、`im:message.reactions:write_only`、`im:message.reactions:read`、`docs:document.comment:read`、`docs:document.comment:create`、`drive:drive.metadata:readonly`；推荐增加 `im:chat:readonly`，用于将出站 `@显示名` 唯一解析为原生 mention
4. 在「事件订阅」中启用 WebSocket 模式，并订阅 `im.message.receive_v1`、`im.message.reaction.created_v1`、`drive.notice.comment_add_v1`
5. 获取 App ID 和 App Secret

### 第 2 步：安装插件

**通过插件市场安装（推荐）：**

在终端执行以下命令：

```bash
codex plugin marketplace add https://github.com/IS908/codex-lark-plugin.git
codex plugin add lark@codex-lark-plugin
```

安装后新开一个 Codex session，让插件的 skills 和 MCP server 生效。

**从源码安装（开发用）：**

```bash
git clone https://github.com/IS908/codex-lark-plugin.git
cd codex-lark-plugin
npm install
```

源码开发时，将 Codex 指向这个插件目录，让它读取 `.codex-plugin/plugin.json`
和 `.mcp.json`。也可以先直接运行 MCP server 的本地 smoke test：

```bash
npm start -- --dry-run
```

dry-run 可在没有真实 Lark 凭证时验证本地模块 wiring；真实启动仍需要在 `~/.codex/channels/lark/.env` 或 shell 环境中配置 `LARK_APP_ID` 和 `LARK_APP_SECRET`。

可选：安装 [lark-cli](https://github.com/larksuite/cli) 以获取完整飞书 API 能力（日历、文档、表格、任务、通讯录等）：

```bash
npm install -g @larksuite/cli
npx skills add larksuite/cli -y -g
```

### 第 3 步：配置凭据

**交互式配置（推荐）：**

```text
$lark:configure setup
```

引导式完成所有配置 -- 凭据、访问过滤、记忆参数调优。

**快速配置：**

```text
$lark:configure <app_id> <app_secret>
```

**手动配置：**

```bash
mkdir -p ~/.codex/channels/lark
cat > ~/.codex/channels/lark/.env << 'EOF'
LARK_APP_ID=cli_your_app_id
LARK_APP_SECRET=your_app_secret
EOF
```

保存凭据后执行 live 诊断：

```text
$lark:configure doctor
```

doctor 会只读核验凭据、应用身份、权限和 WebSocket 配置。飞书当前的只读应用
API 不返回消息事件订阅清单，因此这些事件会明确显示为需要人工核对的 `WARN`，
不会误报为 `PASS`。

在源码 checkout 或已安装插件目录中运行以下命令，可以只读盘点本地工作目录，
无需飞书凭据，也不会连接飞书：

```bash
npm run --silent doctor -- --workspace-storage
npm run --silent doctor -- --workspace-storage --json
```

盘点使用已配置的 exec 和 continuation 根目录，相同真实路径只扫描一次，每个根目录
列出占用最大的 20 个顶层条目。分配大小来自文件系统块计数，逻辑大小来自文件和链接长度；
嵌套根目录的结果不可相加。依赖和 Git 分类仅描述内容，不表明归属或可删性。不会扫描符号链接
目标或不同文件系统；扫描不完整或根目录不可用时会报告并返回非零退出码。不会删除或迁移任何文件。

可按持久化归属账本预览已配置的托管临时目录：

```bash
npm run --silent doctor -- --workspace-cleanup-preview
npm run --silent doctor -- --workspace-cleanup-preview --json
```

预览报告有限范围的占用估算和保留原因，不生成删除清单。最低保留时长使用
`LARK_CONTINUATION_RETENTION_DAYS`；未知、活动、仍被引用或已变化的路径均保留。
未登记和历史目录不会成为候选。命令不会启动插件、连接飞书或修改托管目录；结果只反映扫描时刻。

任务结束不等于后台进程已退出。执行过的运行需要证明最后使用发生在同一可信本地主机的上一次系统启动，
且没有未完成的执行或投递引用；重启插件本身不满足此条件。目前此证据仅支持已核验的 Apple silicon Mac
和内置物理 Data 卷；其他主机的已执行目录仍保留。Git 工作区还必须能从固定缓存恢复，且和首次交付时的基线
一致，包括跟踪文件、未跟踪文件和本地 Git 元数据。空目录也必须符合初始元数据基线。
扩展属性有变化或无法验证、存在挂载别名（已验证的 macOS Data 系统映射除外），
或安装器、运行留下额外内容时，都会保留。Linux 由 `attr` 软件包提供的系统
`/usr/bin/getfattr` 核验扩展属性；缺失时保留受影响的目录。在 Linux 上运行完整的
`npm test` 前，请安装 `attr`；测试还需要其中的 `setfattr`。

#### 显式启用启动清理

先检查只读预览，再由管理员创建仅所有者可写的
`~/.codex/channels/lark/runtime-config/managed-workspace-cleanup.json`：

```json
{
  "version": 1,
  "enabled": true,
  "maxScratchBytes": 10737418240,
  "maxRunsPerStartup": 4
}
```

文件缺失或设置为 `{"version":1,"enabled":false}` 时关闭。启用后在插件启动、
接收消息和启动任务 worker 之前运行一次；dry-run 和 doctor 不清理。
容量阈值按托管临时根目录实际分配的字节计算，不保证能回收到阈值。
扫描完整且超过阈值时，才会登记满足 `LARK_CONTINUATION_RETENTION_DAYS`
的新候选。已中断的登记优先恢复，即使此时低于阈值。每次处理 1 至 32 个运行，
默认 4 个，结果计数和原因写入 stderr。未知文件计入占用，但不作为候选。

托管临时目录需与插件状态、配置、记忆和收件箱目录隔离。Linux 需要系统 `/usr/bin/python3` 和
`attr`，macOS 需要 Apple Command Line Tools 内受信任的 Python 3；插件不会
安装缺失工具。无法证明进程已停止的运行（包括执行过的 Linux 运行）仍受保护。
维护期间不要改动配置、注册表、临时目录或隔离目录。正式产物和重试输入不受清理影响。
清除不可逆；未能验证或只清除了一部分的隔离目录保留，需人工核对，不能按名称猜测后恢复或删除。

#### 选择工作项目

管理员可选建 `~/.codex/channels/lark/runtime-config/workspace-projects.json`，
将示例路径替换为实际目录：

```json
{
  "version": 1,
  "roots": [{ "name": "apps", "path": "/Users/you/workspace/apps" }],
  "projects": [{ "root": "apps", "name": "demo", "path": "demo" }],
  "default": "apps/demo"
}
```

在 exec 模式下，消息首行写 `/project apps/demo` 或 `/project path:apps/demo`（群里可先
`@机器人`），下一行写请求。仅写项目名时，必须在所有根中唯一；`path:` 支持绝对路径或相对
`LARK_CODEX_EXEC_CWD` 的路径。显式选择无效时不会回退。已保存的选择优先于可选的 `default`；
未绑定项目的旧会话和旧 Cron 保持原行为。

切换项目会开启新的 Codex 会话。新建的提示词型 Cron 和 Async Task 继承选择；显式选择项目并
更新（upsert）已有 Cron 只影响之后入队的运行。绑定记录真实路径和文件系统身份，改注册表不会
让已保存的会话或运行换目录，目录被移动或替换时需为新工作重新显式选择。绑定目录必须已在
`LARK_CODEX_EXEC_CWD` 授权范围内，Async Task 还必须在 `LARK_CONTINUATION_WORKING_ROOT` 内。
注册表不会扩大权限、改变沙箱、创建 checkout 或移动文件。

#### 托管运行目录

可通过创建 `~/.codex/channels/lark/runtime-config/managed-workspace.json` 启用：

```json
{
  "version": 1,
  "scratchRoot": "/Users/you/workspace/run-scratch",
  "artifactRoot": "/Users/you/workspace/run-artifacts"
}
```

请先创建两个 POSIX 目录。目录必须由插件账号拥有、不能由其他用户写入、互不嵌套，且都在
工作负载原有授权范围内。托管目录不能与当前选择、项目注册表或账本历史绑定中的源码项目重叠。
托管路径及其上级目录必须保护目录项不被非受信账号写入；macOS 的扩展 ACL 只接受拒绝条目。
`workspace-write` 模式需绑定源码项目。
目录授权不能隔离已作为插件账号拥有无限制访问的其它进程。`danger-full-access` 的前台和
Cron 不支持启用托管目录。

每次运行登记各自的临时目录和正式产物目录，重试不会从修改后的配置重新选择根目录。
托管 Async Task 的 `/task status ID` 会显示已提交 checkpoint 的产物 ID；即使临时目录不可用，
也可以在私聊或任务原群原话题用 `/task artifact ID ARTIFACT_ID` 请求投递正式文件。
待投递请求可跨重启恢复，上传前会再次校验文件。
配置不会迁移或清理现有文件。

提示词型 Cron 可在任务提示词中显式要求文件交付。托管运行最多登记 5 个非空正式文件，
每个不超过 30 MB。报告确认发送后，投递队列再校验并以回复方式发送附件；附件失败不会重发报告。
如需原生图片预览，使用独立的 Cron 图片登记；现有托管文件附件仍按文件投递。

托管前台 IM 轮次在发送前登记文本回复和用户明确要求的正式文件。文本回复确认后，插件重连或
重放同一轮次时，可在不重跑 Codex、无需临时目录的情况下发送待投递附件。恢复时会重新核对
路由授权；结果不确定的发送不会自动重试。

#### 可选的本地 Git 对象复用

启用托管运行目录后，操作者可在 `managed-workspace.json` 同目录创建
`workspace-git-sources.json`，只为显式绑定的源码项目开启复用：

```json
{
  "version": 1,
  "projects": [{
    "source": "/Users/you/workspace/app",
    "cache": "/Users/you/workspace/git-cache/app-snapshot",
    "repositoryId": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "scope": "local-app",
    "commit": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  }]
}
```

路径使用规范绝对路径；`repositoryId` 为稳定的 64 位十六进制标识，不是 URL 或密钥；
`commit` 为完整提交 ID。登记文件必须由操作者保护，且位于所有执行授权根之外。缓存必须预先
存在于原有授权范围内，并与源码、临时目录、产物目录分离。按[本地缓存准备步骤](README.md#optional-local-git-object-reuse)
从已获授权的本地仓库生成对象包。不要原地替换缓存、对其执行维护，或用同一个目录登记不同的缓存键。

此功能需要支持命名权限配置的原生 Codex CLI（已在 macOS 和 Linux 的 `0.171.0` 验证），以及系统 Git
`/usr/bin/git`。请将 `LARK_CODEX_EXEC_COMMAND` 指向原生可执行文件，而不是 shell 或 npm 包装器。
Linux 使用官方 `0.171.0` 软件包，保留 `bin/codex`、`codex-package.json`、
`codex-resources/bwrap` 和 `codex-path/rg` 的原有目录布局。程序及辅助程序应装在所有插件可写目录之外，由操作者保护。
首次启用登记前请先停止服务，确保已有沙箱命令全部结束；启用后子进程只使用系统 `PATH`。
组可写的启动路径、不兼容的配置或命令规则、以及不支持的挂载布局均会被拒绝。
运行只写自己的 checkout 和索引；源码与共享缓存保持只读，宿主 CLI 工具不可用。删除或修改登记会
阻止不再匹配的已接纳运行，包括重启后的重试。不会拉取远端、迁移或清理文件，也不会回退到源码。

npm 和 pip 可另行登记离线缓存；每次运行仍使用自己的安装目录。参见[离线依赖缓存配置](docs/workspace-dependencies.md)。

### 第 4 步：启动

通过插件市场安装时，插件会随 Codex 自动启动，首次运行时会自动安装依赖。
不要再执行下面的手动启动命令，否则可能启动第二个本地实例。

只有从源码安装或开发时才需要手动启动：

```bash
npm start
```

源码 checkout 也支持 `bash scripts/start.sh` 启动脚本，用于加载本地 `.env`、
校验 Node.js 版本并为 stderr 日志增加时间戳；插件市场安装不需要该脚本。

### 更新插件

**插件市场：**

```bash
codex plugin marketplace add https://github.com/IS908/codex-lark-plugin.git
codex plugin add lark@codex-lark-plugin
```

重新安装后新开一个 Codex session。

**从源码：**

```bash
cd codex-lark-plugin
git pull
npm install
```

`~/.codex/channels/lark/.env` 中的配置不受更新影响。更新后需新开 Codex session 或重启 Codex 生效。

查看当前版本：

```bash
node -e "console.log(require('./package.json').version)"
```

### 发布到 GitHub

首次公开 push 前，先确认仓库元信息，并确保本地凭据没有进入暂存区：

```bash
npm install
npm test
npm run check:release-version
npm run audit:deps
git status --short --ignored
```

仓库会有意提交 `.env.example`、`.mcp.json`、`.codex-plugin/`、`.agents/plugins/marketplace.json` 和可独立运行的 `plugins/lark` 插件市场包装目录。根目录 `src/` 是唯一应用源码；`npm run build:plugin` 会将其打包为安装后使用的 `plugins/lark/runtime/` 入口文件。不要直接修改这些生成的 runtime 文件。根目录 `skills/` 是共享 Skill package 的规范目录，`plugins/lark/skills/` 是内容必须完全一致的插件市场发布镜像，`npm run check:skill-mirror` 会校验两者。其他生成产物、依赖、本地 `.env*` 文件、日志、编辑器/工具状态会由 `.gitignore` 忽略。

发布版本检查清单：

- 同步更新 `package.json`、`package-lock.json`、`plugins/lark/package.json` 和 `plugins/lark/package-lock.json`。
- 同步更新 `.codex-plugin/plugin.json` 和 `plugins/lark/.codex-plugin/plugin.json`；Codex 会根据 manifest version 选择插件 runtime cache 目录，manifest 版本滞后可能导致新 package 仍从旧 cache 运行。
- 更新 README 徽章和 `CHANGELOG.md` release heading。
- 先运行 `npm ci`，再运行 `npm run build:plugin`，确保市场插件使用锁定依赖。运行 `npm run check:runtime-bundle-sync`，并在打 tag 前确认发布提交的 `Runtime bundle` CI 检查通过。
- 运行 `npm run audit:deps` 和 `npm --prefix plugins/lark run audit:deps`；根项目和打包插件的生产依赖图都必须在打 tag 前通过审计。
- 打 tag 前运行 `npm run check:release-version`。MCP server-info version 会在启动时读取 `package.json`，因此 package 版本正确后运行时版本会自动跟随。

新仓库可以这样初始化并发布：

```bash
git init
git add .
git commit -m "Initial release v1.0.0"
git branch -M main
git remote add origin https://github.com/IS908/codex-lark-plugin.git
git push -u origin main
git tag v1.0.0
git push origin v1.0.0
```

如果你要发布到不同的 GitHub owner 或仓库名，打 tag 前同步更新 `README.md`、`README_CN.md`、`.codex-plugin/plugin.json` 和 `plugins/lark/.codex-plugin/plugin.json` 中的 URL。

---

## 记忆系统

### 三层架构

| 层级 | 名称 | 作用域 | 注入方式 | 存储位置 |
|------|------|--------|----------|----------|
| Layer 1 | Buffer（短期/工作记忆） | 当前 session，按 chatId 隔离 | 直接处理（Codex 直接读取这些消息） | 内存 `Map<chatId, Message[]>` |
| Layer 2 | 情景记忆（中期记忆） | 持久化，按 chatId / threadId 隔离 | 冷注入 -- 关键词/语义搜索取 top-N | `episodes/<chatId>/<timestamp>.md` |
| Layer 3 | 语义记忆（长期记忆） | Profile 按 userId 隔离；Skill 全局共享 | 热注入（Profile 始终注入）+ 冷注入（Skill 搜索后注入） | `profiles/<userId>.md`、`skills/<name>.md` |

### 隔离模型

| 记忆类型 | 作用域 | 可见范围 |
|----------|--------|----------|
| 用户画像 (Profile) | 按 userId | 仅在该用户发送消息或被 @提及 时注入 |
| 话题情景 (Thread Episode) | 按 chatId + threadId | 仅在该话题内的消息中注入 |
| 会话情景 (Chat Episode) | 按 chatId | 该会话内所有参与者共享 |
| 技能 (Skill) | 全局 | 可被任意用户/会话搜索和注入 |

同一个 `(chat_id, thread_id)` 下未变化的记忆块会在
`LARK_MEMORY_DEDUP_WINDOW_MS` 窗口内去重（默认 30 分钟）。Profile 被抑制时会留下一个
`<memory_context_omitted>` 小占位；episode / skill 会直接省略，直到内容变化或窗口过期。
如果投递给 Codex 失败，该 scope 的去重状态会失效，下一轮重新注入完整上下文。

### 蒸馏管道

| 阶段 | 描述 | 状态 |
|------|------|------|
| 阶段 1：Buffer -> Episode（对话蒸馏） | 静默超时或 Codex 主动调用 `save_memory` 时触发。Codex 将原始对话压缩为 3-5 句摘要，过滤寒暄和无效信息 | MVP 已实现 |
| 阶段 2：Episodes -> Profile（事实提取） | 可选启用；针对活跃用户从近期 episode 提取画像事实，受最小 episode 数、按用户冷却、L1/L2 安全网和审计日志约束 | 门控可用 |
| 阶段 3：Episode 压缩/归档 | 某会话下情景文件过多时，将最旧的合并为历史概要，删除已合并文件 | 后续迭代 |

---

## 配置参考

配置项的类型化元数据以 `src/config-schema.ts` 为唯一来源。完整的类型、默认值、
约束、敏感性、说明和适用功能请查看生成的
[配置参考](docs/configuration-reference.zh-CN.md)。修改配置时先编辑 schema，
再运行 `npm run generate:config`；CI 会拒绝未同步的生成产物。

### 必填

| 变量 | 说明 |
|------|------|
| `LARK_APP_ID` | 飞书应用 App ID |
| `LARK_APP_SECRET` | 飞书应用 App Secret |

### 运行时访问控制

访问控制改由
`~/.codex/channels/lark/runtime-config/access-control.json` 管理，不再放在
`.env` 中。`LARK_OWNER_OPEN_ID` 仍是不可变的信任根；只有 owner 可以通过
飞书里的 `/access` 或 `manage_access_control` 工具修改运行时访问控制，且
每次尝试都会写入审计日志。

```json
{
  "version": 1,
  "revision": 3,
  "updated_at": "2026-07-11T00:00:00.000Z",
  "updated_by": "ou_owner",
  "allowed_user_ids": ["ou_xxx"],
  "allowed_chat_ids": ["oc_xxx"],
  "group_no_mention_chat_ids": ["oc_trusted"]
}
```

文件不存在时表示没有用户/群聊白名单，普通消息放行，同时没有任何群开启免
@ 触发。启动时只加载一次；owner 修改会原子持久化并立即更新内存快照。
直接改文件需要重启后生效；无效文件或失败的修改不会替换 last-known-good
快照。

白名单语义仍是 OR：`allowed_user_ids` 和 `allowed_chat_ids` 都非空时，
发送者匹配或群聊匹配任一条件即放行。文档评论事件只按
`allowed_user_ids` 过滤，因为合成的 `doc:<file_token>` chat id 无法匹配
真实群聊。

默认情况下，群聊消息仍然必须显式 @bot 才会触发。把群聊 chat id 加到
`group_no_mention_chat_ids` 后，该可信群可以免 @ 触发。未 @ 的 top-level
消息只有像明确问题/命令，或包含可操作的 Lark/飞书资源链接时才会进入；
这些群里的 thread reply 可以进入 Codex，并带上 `unmentioned_group_trigger=true`，prompt 会要求 Codex 对
低置信或无关消息返回 `[LARK_NO_REPLY]`。

owner-only 飞书命令：

```text
/access
/access list
/access add user ou_xxx
/access remove user ou_xxx
/access add chat oc_xxx
/access remove chat oc_xxx
/access add chat current
/access remove chat here
/access add no-mention oc_xxx
/access remove no-mention oc_xxx
/access admin list users
/access admin list chats
/access admin list no-mention
```

`/access` 和 `/access list` 只返回当前调用者/当前群聊的状态，例如
`User access: allowed`、`Chat access: allowed`、`No-mention mode: enabled`。
普通状态查询和 add/remove 结果不会返回完整配置 ID 列表。owner 需要查看完整
runtime access 配置时，使用上面的显式 admin list 命令。

`current`、`here`、`当前群聊`、`当前群聊id` 会由 bridge 根据当前飞书事件解析，
不会交给模型猜测。写入 chat 类列表前必须满足 `oc_...` 格式，并通过飞书
`chat.get` 可访问性校验。

### 可选 —— 消息

| 变量 | 默认值 | 说明 |
|---|---|---|
| `LARK_TEXT_CHUNK_LIMIT` | `4000` | 单条消息最大字符数 |
| `LARK_QUEUE_HANDLER_TIMEOUT_MS` | `LARK_CODEX_EXEC_TIMEOUT_MS + 60000` | 每个 thread 的队列兜底超时时间（毫秒）。`0` 表示关闭兜底；小于 `LARK_CODEX_EXEC_TIMEOUT_MS + 60000` 的正数会自动抬高到该下限，确保常规 exec 超时由 `codex exec` 层负责并能发送失败回复。 |
| `LARK_REPLY_OBLIGATION_TIMEOUT_MS` | `max(60000, LARK_CODEX_EXEC_TIMEOUT_MS + 60000)` | 可见回复或 defer 前的最长等待时间，超时后记录未满足的 Lark turn |
| `LARK_CODEX_EXEC_COMMAND` | `codex` | exec delivery 使用的 Codex CLI 命令 |
| `LARK_CODEX_EXEC_CWD` | `~/.codex/channels/lark/codex-exec-workdir` | `codex exec` 的工作目录；保持目录内没有 `.mcp.json`，避免递归加载当前 Lark MCP server |
| `LARK_CODEX_EXEC_TIMEOUT_MS` | `600000` | 单次 `codex exec` 超时时间 |
| `LARK_CODEX_EXEC_SANDBOX` | `workspace-write` | 传给 `codex exec` 的沙箱：`read-only`、`workspace-write` 或 `danger-full-access` |
| `LARK_CODEX_EXEC_MODEL` | （空） | exec delivery 的全局可选模型覆盖。实时 chat 可在 `LARK_CODEX_EXEC_USE_SESSIONS=true` 时通过 `/model <model-id>` 按 chat/thread 覆盖 |
| `LARK_CODEX_EXEC_PROFILE` | （空） | exec delivery 的可选 Codex 配置 profile；启动时会提示该 profile 是否疑似包含 Lark MCP server |
| `LARK_CODEX_EXEC_IGNORE_USER_CONFIG` | `true` | 传 `--ignore-user-config` 给 `codex exec`，避免递归加载当前 Lark MCP server |
| `LARK_CODEX_EXEC_USE_SESSIONS` | `true` | 为每个飞书 `chat_id` / `thread_id` 恢复一个 Codex exec session，以保留多轮上下文；这不是接管某个已经打开的终端 TUI 交互 session。 |
| `LARK_EXEC_PROGRESS_ENABLED` | `true` | 为长时间运行的可见 turn 启用有界 Codex exec 过程消息侧通道 |
| `LARK_EXEC_PROGRESS_MAX_MESSAGES` | `3` | 每个 Codex exec turn 最多发送多少条过程消息 |
| `LARK_EXEC_PROGRESS_MAX_CHARS` | `300` | 单条过程消息最大字符数 |
| `LARK_EXEC_PROGRESS_MIN_INTERVAL_MS` | `15000` | 同一 turn 内两条过程消息之间的最小间隔 |
| `LARK_EXEC_PROGRESS_POLL_INTERVAL_MS` | `250` | 父进程轮询 progress JSONL 的间隔 |
| `LARK_CODEX_EXEC_TOOL_TRACE` | `false` | 启用本地 `codex exec --json` 工具执行 trace，写入 `trace.log`；不会把工具过程渲染到飞书回复里 |
| `LARK_CODEX_EXEC_TOOL_TRACE_MODE` | `compact` | trace 模式：`compact` 写脱敏摘要；`full` 写脱敏/截断后的事件 JSON；`hidden` 是兼容模式，本地按 compact 记录且不向飞书展示工具过程 |
| `LARK_CODEX_EXEC_TRACE_LOG` | `~/.codex/channels/lark/logs/trace.log` | 本地 codex exec tool trace 文本日志路径 |
| `LARK_CARD_FOOTER_METRICS_ENABLED` | `true` | 为 Codex exec 生成的卡片回复追加紧凑运行指标 footer；纯文本回复不变 |
| `LARK_CARD_FOOTER_METRICS_TOKEN_USAGE_THRESHOLD` | `20000` | 仅当上报的 total tokens 超过该阈值时，在卡片 footer 中显示 token usage |

实时飞书/Lark chat 支持轻量控制命令。`/help` 从解析器共用的命令定义生成，
避免帮助文本静默漂移。model、access、flush 和 new-session 尝试都会写入审计日志：

```text
/help              展示当前支持的聊天指令和权限范围
/model             查看当前 chat/thread 的实际模型
/model <model-id>  为后续实时 turn 设置 chat/thread 模型覆盖
/model reset       只清除当前 chat/thread 的模型覆盖
/flush             立即蒸馏 buffered context，并继续使用当前 Codex session
/new               先蒸馏 buffered context，下一个 turn 开始使用新 session
/task list [--status pending,failed]
                   列出持久化后台任务，可按状态过滤
/task status ID    查看有权限任务的执行和投递状态
/task cancel ID    取消排队中或运行中的任务
/task retry ID     用新 Job ID 克隆未完整交付的终态任务
/task retain ID on|off
                   开启或关闭自动清理豁免
/task delete ID    脱敏删除终态任务

Owner-only：
/access            查看当前用户/群聊/no-mention 访问状态
/access ...        管理运行时访问控制
```

模型解析顺序是：chat/thread override，然后是 `LARK_CODEX_EXEC_MODEL`，
最后回落到 Codex CLI 默认值。override 存在现有 `codex-sessions` 记录上，
并跟随同一套 retention 生命周期。`/flush` 会把当前 chat/thread buffer 持久化到
memory，不改变 session pointer，也不建立 raw-context 隔离边界。`/new` 会先执行
同一套安全 flush，再原子推进当前 chat/thread 的持久化 generation boundary
（`cutoffMessageId` + `cutoffTimestampMs`），并清除当前 chat/thread 的 session
pointer。下一个 turn 会启动新的 Codex session，最多只注入一次有上限的 handoff
summary，并在最终 prompt 组装前过滤 cutoff 之前的 Recent Thread Context 以及
quoted/root/hydrated message 正文。边界前的显式 quoted 旧消息默认不会自动跨界注入，
prompt 只保留紧凑的省略标记。长期记忆、任务、访问控制和模型 override 都保留。
如果蒸馏或 boundary 持久化失败，buffered context、当前 session pointer 和旧
generation boundary 都会保留。

当 `LARK_CODEX_EXEC_TOOL_TRACE=true` 时，父进程会扫描 `codex exec --json`
stdout 中的工具执行事件，并把脱敏的人类可读文本行追加到
`LARK_CODEX_EXEC_TRACE_LOG`。这只用于本地排障：飞书仍只接收最终回答或受限
progress 消息。`compact` 记录精简文本行：工具/类型、状态、trace id、耗时和
脱敏后的参数/错误摘要；`full` 记录脱敏/截断后的事件结构。trace 行靠前位置会带
`log_id` 和 `run_id`：普通飞书消息 turn 使用 source message id 作为
`log_id`，cronjob prompt turn 使用稳定的 `job_id`，`run_id` 用于区分同一来源的
多次执行。本地 trace 行只展示紧凑 run id（`TRACE_RUN_ID_DISPLAY_LENGTH=16`，
去掉分隔符）以保持日志可读，但查询仍可传完整内部 `run_id`。启用 trace 后，
exec action bridge 会暴露有界 `get_run_trace` 查询：只能查询当前/引用消息、有权限
的 cronjob，或 creator/owner 可见的 continuation Job，并只返回脱敏结构化摘要，
不暴露原始 `trace.log` 内容。
debug、audit 和 trace 日志时间都使用 `LARK_CRON_TIMEZONE`
并带显式 UTC offset，三者共享[本地诊断日志文本格式](docs/local-diagnostic-logs.md)。

生成卡片回复时，`LARK_CARD_FOOTER_METRICS_ENABLED=true` 会在最终
`turn.completed` 事件可用后追加紧凑运行指标 footer，例如
`🔧4 · 🧩2 · ⏱18s · 📊 I62.4k(C48.2k) O1.3k T63.7k`。已有业务 footer
会保留在前面，runtime footer 追加在后面。usage 不可用或 `total_tokens`
未超过 `LARK_CARD_FOOTER_METRICS_TOKEN_USAGE_THRESHOLD` 时不会显示 token
段，但仍会显示耗时。工具调用按维护的 Codex JSONL item/call allowlist
和稳定 ID 去重，失败或取消的调用尝试也计一次。Skill 指标是成功读取
`*/skills/*/SKILL.md` 后按 Skill 去重的 best-effort 数量；Subagent 指标只统计
明确的启动事件或成功且可观察的 spawn 调用。Skill/Subagent 观察状态为
`partial`；完全不可观察时，trace/debug 日志记录 `unavailable`，footer 隐藏对应
段而不会显示成权威的零。遇到未知 JSONL item 类型时，工具调用状态也会从
`complete` 降为 `partial`。

exec delivery 可以为长时间运行的可见 IM / 文档评论 turn 暴露一个有界过程消息侧通道。
父进程创建临时 JSONL 文件，并把文件路径和本 turn token 传给子 `codex exec` 进程；
子进程可以追加签名的 progress event。父进程会校验 token 和 schema，拒绝
`chat_id` / `open_id` 等身份字段，丢弃重复或低信息量的“正在处理”类 filler，并按配置限制
条数、长度和发送频率；通过校验的过程消息会在最终回复前走同一个 IM 或文档评论回复路径。
如果 progress 文件创建失败，本 turn 会自动关闭过程消息，但最终回复仍会正常发送。
progress 目录会限制为当前本地用户可访问（`0700`），JSONL 文件为当前用户读写（`0600`）。
超过 12 小时的 `.lark-progress/turn-*` 残留会在启动时清理，并由每小时一次的 best-effort
清理继续回收。

exec delivery 也内置父进程 action bridge，用于处理子 `codex exec` 进程不能安全调用当前 MCP server 的内置动作：`save_memory`、`create_job`、`list_jobs`、`get_job`、`run_job`、`update_job`、`disable_job`、`delete_job`、`upsert_job`、`run_local_cli_tool`、`manage_access_control`、`send_message` 和 `recall_message`。父进程会为每个 `codex exec` turn 创建 owner-only 的 action JSONL 侧通道，只把文件路径和 per-turn token 交给子进程；子进程把结构化 action request 写入该侧通道，stdout 始终只作为用户可见回复文本。父进程校验 token/schema，拒绝子进程提供的身份字段，使用当前飞书事件派生调用者身份，在本地执行通过校验的动作；格式错误的 action request 会被标记为失败，而不是递归加载 Lark MCP server。`run_job` 仅允许任务创建者调用，并同步复用原 prompt、model、目标 chat 和 scheduler/report 路径。`send_message` 可用插件运行时身份发送本地 image/file、当前入站消息已下载的第一张图片，或 quoted/replied message 的第一张图片；也支持有序 `kind=rich` 文本+图片 parts，优先发送一条飞书富文本 post，失败时按顺序拆分消息并保持 thread context。音视频和交互卡片仍是后续独立设计切片。

外部项目管理系统写操作不再内置在 Lark plugin 核心里。创建 GitHub/GitLab issue、Jira ticket、Linear issue、PR，或周期复盘 proposal，应由用户自定义 skill、custom MCP、Codex runtime 已有工具，或 allowlisted `run_local_cli_tool` 承载。插件只提供 Lark channel、身份、cronjob、审计和通用本地工具边界；具体 provider 的策略应放在插件之外。

因为 exec delivery 是单轮流程，插件也会拦截容易误导的“回复后继续办事”承诺。最终回答不能声称 Codex 会在可见飞书回复发出后继续创建、提交、回贴链接或稍后处理，除非本轮成功创建了明确的 continuation 或 cronjob；其他 structured action 以及 `[LARK_DEFER]` / `[LARK_NO_REPLY]` 都不代表后台工作已建立。guard 会忽略 fenced code、引用文本、设计讨论和否定说明；真正未兑现的后续承诺会被替换为安全说明。

SDK 迁移 smoke 命令、rollout 控制、rollback 步骤和兼容路径移除门槛见
[SDK channel rollout](docs/sdk-channel-rollout.md) 与
[transition compatibility matrix](docs/transition-compatibility.md)。

### 可选 -- 本地 CLI 工具

`run_local_cli_tool` 是可选的 sandbox host-tool bridge，用于可信的 host-local CLI 或
skill-backed workflow，例如 `lark-cli`。只有当 `LARK_CODEX_EXEC_SANDBOX` 为
`read-only` 或 `workspace-write`，且至少配置了一个 allowlisted 工具时，才会在
`codex exec` prompt 里暴露。它是附加能力，不是外部系统操作的唯一通道：Codex 仍可使用当前
runtime 已有的 skill、connector、MCP tool、runtime tool，或在可用时使用普通 CLI。缺少
bridge 配置不应直接导致 Codex 停在草稿。

这个 bridge 不会执行 shell 字符串，也不会改变普通 `codex exec` 的沙箱设置。前台调用从
`IdentitySession` 解析真实调用者；continuation 调用使用认证来源事件持久化的 creator 身份。
两条路径都按同一份工具配置授权，应用一种参数过滤模式，使用
`spawn(command, args, { shell: false })` 执行，捕获有上限的输出，脱敏常见 secret，并写审计日志。
默认情况下，子进程只会收到少量运行必需环境变量（`HOME`、`PATH`、临时目录、用户和 locale 键）。
需要父进程环境变量时使用 `envAllowlist` 显式放行；需要固定值时使用字面量 `env`；
只有完全可信且确实需要完整插件进程环境的工具才应设置 `inheritEnv: true`。

配置文件：`~/.codex/channels/lark/runtime-config/local-cli-tools.json`。

```json
{
  "tools": {
    "lark_cli": {
      "command": "/opt/homebrew/bin/lark-cli",
      "allowedSubcommands": ["doc", "drive", "sheets"],
      "paramBlocklist": ["--token", "--secret", "--app-secret", "--debug-dump-env"],
      "envAllowlist": ["LARK_APP_ID"],
      "timeoutMs": 30000,
      "maxOutputBytes": 65536,
      "retrySafeStructuredValidation": true,
      "allowedCallers": "owners"
    },
    "lark_doc_create": {
      "command": "/opt/homebrew/bin/lark-cli",
      "fixedArgs": ["doc", "create"],
      "paramAllowlist": ["--title", "--content", "--folder", "--format"],
      "env": { "LARK_CLI_OUTPUT": "json" },
      "timeoutMs": 30000,
      "maxOutputBytes": 65536,
      "allowedCallers": "lark_allowed_user_ids"
    },
    "my_tracker_create_item": {
      "command": "/Users/you/bin/my-tracker-create-item",
      "fixedArgs": [],
      "paramAllowlist": ["--project", "--title", "--body", "--label"],
      "timeoutMs": 30000,
      "maxOutputBytes": 65536,
      "allowedCallers": "owners"
    }
  }
}
```

`allowedCallers` 支持 `"owners"`、`"lark_allowed_user_ids"`、`"public"`，或显式
Feishu/Lark `open_id` 数组。每个工具必须且只能设置 `paramAllowlist` 或
`paramBlocklist` 其中一个。`command` 必须是绝对路径。
`envAllowlist` 和 `env` 里的环境变量名必须是 shell 兼容名称，例如 `LARK_APP_ID`
或 `CUSTOM_SAFE`。
`retrySafeStructuredValidation` 默认为 `false`。仅当可信 CLI 明确保证 exit code 2
的 JSON validation envelope 在任何副作用发生前返回时才启用；启用后 continuation
可以自动修正并重试该调用。

默认 bounded continuation 可以在 sandboxed Codex 进程保持禁网时使用这些工具；trusted profile
可以独立启用 sandbox 网络，但父进程宿主 bridge 仍执行自身白名单。创建任务时写入的
`required_tools` 只声明额外的父进程宿主 CLI；`exec_command`、`apply_patch` 等 Codex 标准工具不能
写入，普通仓库分析应使用 `required_tools: []`。非空条目必须是 `tools` 下完全一致的 key（例如
`lark_cli`）；未知名称会在 Job 落库前被拒绝。执行时该工具仍须存在，且其 `allowedCallers` 必须允许
任务持久化的 creator。`required_tools` 只声明任务意图，不是第二份白名单，也不会自行授予命令
权限。需要宿主工具时，应明确要求前台 turn 使用已配置的工具名由创建 action 写入该声明。已有
`required_tools: []` 的任务不会自动获得权限，需要重新创建。

每个 continuation step 最多请求一次宿主工具。父进程会先持久化请求指纹，再启动配置的命令，并把
有上限且已脱敏的结果回灌给同一个 sandboxed Codex session。恢复时，已完成调用复用已存结果；仍处于
执行中的调用视为外部结果不确定，任务会进入 blocked，而不会自动重放。

外部 tracker 示例是用户自有 wrapper，不是插件提供的内置工具或保留 action 名。例如上面的
`my_tracker_create_item` 应是仓库外的本地脚本，并由脚本自己完成参数校验、必填字段检查、
provider CLI 能力探测，以及在开启真实写入前的参数组装 dry-run 测试。也可以通过独立的
provider-specific skill 或 custom MCP server 暴露。核心插件不解析 GitHub/GitLab/Jira/Linear
语义，也不提供内置 issue 或 PR 创建工具。

### 可选 —— 确认回应

| 变量 | 默认值 | 说明 |
|---|---|---|
| `LARK_ACK_EMOJI` | `MeMeMe` | 收到消息时的 emoji 回应。留空可禁用 |
| `LARK_DOC_COMMENT_ACK_EMOJI` | `THUMBSUP` | 收到文档评论 @bot 事件时保留的 emoji 回应。留空可禁用 |
| `LARK_BOT_MESSAGE_TRACKER_SIZE` | `500` | 用于 reaction 事件路由和 bot 消息修改保护的 bot 消息 ID 追踪上限（FIFO） |

### 可选 -- Feishu API 可靠性

| 变量 | 默认值 | 说明 |
|---|---|---|
| `LARK_FEISHU_API_TIMEOUT_MS` | `30000` | 单次 Feishu API 调用超时时间（毫秒） |
| `LARK_FEISHU_API_RETRY_ATTEMPTS` | `3` | 可重试的临时 Feishu/API/网络错误最多尝试次数 |
| `LARK_FEISHU_API_RETRY_BASE_DELAY_MS` | `250` | 指数退避基础延迟（毫秒） |
| `LARK_DOWNLOAD_MAX_BYTES` | `26214400` | 附件/图片下载最大字节数，超出会拒绝写入 |
| `LARK_DOWNLOAD_TIMEOUT_MS` | `60000` | 附件/图片下载超时时间（毫秒） |

### 可选 —— 定时任务

| 变量 | 默认值 | 说明 |
|---|---|---|
| `LARK_CRON_SCAN_INTERVAL` | `60` | 定时任务扫描间隔（秒） |
| `LARK_CRON_TIMEZONE` | 系统时区 | 新建 cronjob 的默认 IANA 时区，同时用于本地 debug/audit/trace 日志时间戳（如 `Asia/Shanghai`、`UTC`）。每个 job 会在 `meta.timezone` 固化自己的时区；之后修改该环境变量不会静默改变已有任务的执行语义 |

### 可选 -- Codex Exec Session Health

Session health 提醒默认关闭，仅当 `LARK_SESSION_HEALTH_ENABLED=true`、
`LARK_OWNER_OPEN_ID` 已设置且 Codex exec session resume 启用时才运行。Session retention
只会清理本插件 `codex-sessions/` 目录里的 resume-pointer JSON 文件；不会 clear、compact、
reset 或删除 Codex CLI 自己的 transcript/session 数据。

当 Codex exec JSONL 暴露 token/context usage 时，monitor 会优先使用真实 usage；
否则 fallback 到较弱的启发式：同一 chat/thread 下的 exec turn 数和桥接层观察到的
prompt bytes。提醒只会在安静窗口发送给 owner：消息队列空闲、ack reaction 已清空、没有待
满足的 reply obligation。重复提醒会指数退避，并受每个 session episode 的次数上限约束。
当同一 chat/thread 返回新的 Codex session id（例如 stale session 恢复后新建会话）或插件进程重启时，
该 episode 计数会重置。

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_SESSION_HEALTH_ENABLED` | `false` | 启用长时间 Codex exec session 的 owner DM 提醒 |
| `LARK_SESSION_HEALTH_TURN_THRESHOLD` | `80` | 同一 chat/thread session 达到该 exec turn 数后提醒 |
| `LARK_SESSION_HEALTH_PROMPT_BYTES_THRESHOLD` | `524288` | 当 Codex exec JSONL 未暴露 token usage 时，桥接层累计观察到的 prompt bytes 达到该值后提醒 |
| `LARK_SESSION_HEALTH_TOKEN_THRESHOLD` | `160000` | 当 JSONL usage 可用时，报告的 Codex exec total tokens 达到该值后提醒 |
| `LARK_SESSION_HEALTH_IDLE_DELAY_MS` | `30000` | 触发后等待多久再检查 idle/quiet gates |
| `LARK_SESSION_HEALTH_COOLDOWN_MS` | `1800000` | 首次提醒后的冷却时间（毫秒） |
| `LARK_SESSION_HEALTH_MAX_COOLDOWN_MS` | `21600000` | 指数退避冷却上限（毫秒） |
| `LARK_SESSION_HEALTH_MAX_NUDGES` | `3` | 每个启发式 session episode 最多提醒次数 |

### 可选 -- Codex Exec Session Retention

插件会在 `~/.codex/channels/lark/codex-sessions/` 下为每个飞书 `chat_id` /
`thread_id` 保存一个很小的 resume pointer。Retention cleanup 只约束这个 pointer 目录；
不会删除 Codex 自己的 session transcript。只有超过 TTL 的记录才会成为候选；active、最近被
触碰、格式异常或不完整的记录都会跳过。可开启 dry-run 在日志中预览候选和统计。

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_CODEX_SESSION_RETENTION_DAYS` | `14` | 保留最近多少天内的 Codex exec resume-pointer 记录 |
| `LARK_CODEX_SESSION_RETENTION_SCAN_INTERVAL_HOURS` | `24` | 周期清理间隔。设为 `0` 可禁用自动清理 |
| `LARK_CODEX_SESSION_RETENTION_DRY_RUN` | `false` | 只预览候选并输出统计，不删除文件 |

### 持久化 Continuation Runtime

durable runtime 依赖 Node.js 24.15.0 及以上版本提供的内置 `node:sqlite`。
v2.9.0 将 Async Task 和 Cron 的 Run、Attempt、lease、outbox 机制一次性切换到
同一个通用 kernel，不保留 legacy Cron executor、双写、灰度开关或 fallback。
Cron 定义仍使用 JSON，只有运行与投递历史进入 SQLite。

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_CONTINUATION_ENABLED` | `true` | 启用持久化后台 continuation 的创建和执行 |
| `LARK_CONTINUATION_MAX_CONCURRENCY` | `1` | 并发 continuation 数（`1`-`4`） |
| `LARK_CONTINUATION_MAX_ATTEMPTS` | `5` | 单个 Job 最大执行 attempt 数（`1`-`20`） |
| `LARK_CONTINUATION_MAX_RETRIES` | `3` | attempt 预算内的可重试执行失败次数（`0`-`10`） |
| `LARK_CONTINUATION_MAX_TOTAL_MINUTES` | `30` | Job 最大存活时间（`5`-`1440` 分钟） |
| `LARK_CONTINUATION_RETENTION_DAYS` | `30` | 终态任务正文和托管 artifact 脱敏前的保留天数 |
| `LARK_CONTINUATION_WORKING_ROOT` | `LARK_CODEX_EXEC_CWD` | continuation 工作目录的绝对授权根目录 |

倒数第二个 attempt 会收到收敛警告。最后一个 attempt 必须返回 `completed`、
`partial`、`blocked` 或 `failed`；若模型仍返回 `continue`，父进程会根据 checkpoint
确定性转换为 `partial`。

自动 retention 从 `completed_at` 开始计时，只清理 terminal delivery 已确认
`delivered` 且 `retain=off` 的终态 Job。清理会删除 attempt/tool-call 明细、progress
事件和托管 artifact，同时保留紧凑 terminal tombstone 与逐项审计结果。非终态、
已 retain、尚未投递或本轮清理失败的 Job 会留待后续扫描。

continuation action 的 `working_directory` 必须相对该 root。例如配置
`LARK_CONTINUATION_WORKING_ROOT=/Users/you/workspace` 后，使用
`working_directory="aitask"` 会在 `/Users/you/workspace/aitask` 下运行。
创建和每次执行都会要求目录已存在，并同时检查词法路径、realpath 和 symlink 越界。

action 不再接受 `capability_profile`。父进程根据已认证 sender 自动派生：`LARK_OWNER_OPEN_ID` 和
当前 `allowed_user_ids` 成员自动使用 `trusted_personal_workspace`；仅通过 `allowed_chat_ids` 放行的
用户保持 `bounded`。`requested_paths` 可选，省略时默认使用规范化后的 `working_directory`；显式
路径可以是绝对路径或相对 working root 的路径，并在创建时校验存在性、规范化为绝对路径后写入
审计。它只是目标预检和审计元数据，不会额外授予能力，也不是读取白名单。trusted profile 请求 Codex CLI
`disk-full-read-access`、开启 sandbox 网络，并允许执行用户目标需要的外部操作。它尚未逐项分类或
交互审批外部副作用，应只授予可信用户；移出 `allowed_user_ids` 后，后续 attempt 会进入 blocked。
权限快照写入 `audit.log`，命令与工具事件强制写入按 Job/attempt ID 关联的 `trace.log`。

每个 Job 都持久化由服务端生成的权限信封。执行时使用“创建快照 ∩ 当前运维策略”：
工作目录必须同时位于两个 root 内，`read-only` 优先于 `workspace-write`，host tool
既要在 Job 中声明，也要继续通过当前 `local-cli-tools.json` 策略。`bounded` Job 保持禁网；只有
服务端根据身份派生且持续满足资格的 `trusted_personal_workspace` 快照才开启网络，且仍不会继承前台 approval
或用户配置。缺少新 profile 字段的旧权限 JSON 会保守读取为 `bounded`，已有 v1/v2 SQLite Job
继续保守迁移。
持久化协议预留 `approval.mode=interactive`，但 v2.2.0 不执行交互审批，遇到该值会
fail closed 为 blocked。未来 coordinator 必须把一次性审批绑定到 operation digest、
请求者/审批者身份、过期时间、审批决定和单次消费记录。

Job、attempt、checkpoint、lease 和终态 outbox 以事务方式存储在
`~/.codex/channels/lark/runtime/continuations/jobs.sqlite`，托管 artifact 位于同级
`artifacts/`。每个 Job 使用独立 Codex execution session；前台 session 只作为来源，
resume 失效时会安全替换，不会改动前台 chat session。后台 runner 固定
`approval_policy=never` 并忽略用户 Codex config；默认 profile 禁网且禁止源码发布，trusted profile
按上文显式权限快照启用全盘读取、网络和外部操作。后台不能调用前台 action bridge、发送 Lark
消息或创建嵌套任务；插件不提供 continuation MCP tool。

`/task` 直接由父进程处理：creator 只能管理自己的任务，`LARK_OWNER_OPEN_ID` 可管理
全部任务。IM 终态消息在 Feishu UUID 一小时去重窗口内安全重试；文档评论在模糊结果后
按 Job marker 有界回读。无法确认时状态变为 `delivery_unknown`，不会盲目重发或重跑。
`LARK_CONTINUATION_ENABLED=false` 只从共享 worker 移除 Async Task，Cron 仍可运行。
SQLite 初始化失败会 fail-closed 地关闭 Async Task 与 Cron 执行；普通前台 chat 仍可用，
且不会启动 legacy Cron fallback。

### 可选 -- 记忆

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_MIN_SEARCH_SCORE` | `0.3` | 最低相关度分数 |
| `LARK_MAX_SEARCH_RESULTS` | `2` | 每次查询返回的最大情景数 |
| `LARK_INACTIVITY_HOURS` | `3` | 自动蒸馏触发的静默时长（小时） |
| `LARK_MAX_EPISODE_BYTES` | `65536` | 单个 episode 文件持久化前的最大 UTF-8 字节数，超出会截断 |
| `LARK_MAX_EPISODE_FILES_PER_SCOPE` | `200` | 每个 chat/thread scope 最多保留的 episode 文件数 |
| `LARK_MAX_EPISODE_SCOPE_BYTES` | `10485760` | 每个 chat/thread scope 最多保留的 episode 总字节数 |
| `LARK_PROFILE_DISTILLATION_ENABLED` | `false` | 启用阶段 2：从近期 episode 提取并写入分层 profile |
| `LARK_PROFILE_DISTILLATION_MIN_EPISODES` | `3` | 同一 chat/thread scope 至少有这么多 episode 才触发一次 profile distillation |
| `LARK_PROFILE_DISTILLATION_MAX_EPISODES` | `5` | 单次 profile distillation prompt 最多包含的近期 episode 数 |
| `LARK_PROFILE_DISTILLATION_COOLDOWN_MS` | `86400000` | 同一用户两次 profile distillation dispatch 之间的冷却时间（毫秒） |
| `LARK_MEMORY_DEDUP_WINDOW_MS` | `1800000` | 同一 chat/thread 内未变化记忆块的去重窗口（毫秒）。设为 `0` 可禁用 |

### 可选 -- 身份 / 隐私（v0.9.0+）

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_OWNER_OPEN_ID` | （空） | 运营者 open_id。用于终端技能（如 `$lark:jobs`）在没有活跃 Lark turn 时通过 `__terminal__` 哨兵 chat_id 解析调用者。未设置时，终端侧的敏感操作将被拒绝 |
| `LARK_IDENTITY_SESSION_TTL_MS` | `max(2h, LARK_INACTIVITY_HOURS × 2h)` | 服务端 `(chat_id, thread_id?) → open_id` 会话条目的 TTL。必须超过自动蒸馏窗口，以保证 flush 触发的工具调用仍能解析到最后的真实用户 |
| `LARK_IDENTITY_SESSION_MAX_ENTRIES` | `5000` | 服务端调用者会话的最大内存条目数，超过后按最旧条目淘汰 |
| `LARK_AUDIT_LOG` | `~/.codex/channels/lark/logs/audit.log` | 追加式文本行审计日志路径。每次敏感工具调用都会追加一行（尽力而为，写入失败不影响工具行为）（v0.11.0+）|
| `LARK_QUOTED_CARD_USER_FETCH_ENABLED` | `true` | 当 bot SDK/raw fetch 无法补齐引用的交互卡片时，尝试用 `lark-cli im +messages-mget --as user` 作为 user 身份兜底。 |
| `LARK_QUOTED_CARD_USER_FETCH_COMMAND` | `lark-cli` | 引用卡片 user fallback 使用的可执行文件。 |
| `LARK_QUOTED_CARD_USER_FETCH_TIMEOUT_MS` | `10000` | 引用卡片 user fallback 的超时时间。 |
| `LARK_QUOTED_CARD_USER_FETCH_MAX_BYTES` | `262144` | 引用卡片 user fallback 捕获 stdout/stderr 的最大字节数。 |

### 可选 -- 资源治理

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `LARK_DEBUG_LOG` | `~/.codex/channels/lark/logs/debug.log` | debug 日志路径。debug 行使用 `LARK_CRON_TIMEZONE` 时间戳并去掉方括号包装，如 `2026-07-10T19:20:50.822+08:00 channel ...` |
| `LARK_LOG_MAX_BYTES` | `5242880` | debug/audit/trace 日志达到该大小后轮转 |
| `LARK_LOG_MAX_FILES` | `5` | 保留的轮转日志文件数量 |
| `LARK_LOG_ARCHIVE_RETENTION_MONTHS` | `6` | 将上个月 debug/audit/trace 日志压缩到 `archive/YYYY-MM/` 并保留这么多个月。设为 `0` 可禁用月度归档 |
| `LARK_INBOX_MAX_AGE_HOURS` | `168` | 启动清理时删除早于该时长的 inbox 下载文件 |
| `LARK_INBOX_MAX_BYTES` | `209715200` | 启动清理时按 LRU 删除 inbox 文件直到低于该总字节上限 |
| `LARK_NAME_CACHE_SIZE` | `1000` | Feishu 用户/群聊展示名缓存上限 |
| `LARK_CHAT_TYPE_CACHE_SIZE` | `1000` | Feishu chat type 缓存上限 |
| `LARK_LATEST_MESSAGE_TRACKER_SIZE` | `1000` | latest inbound message tracker 条目上限 |
| `LARK_CARD_CONTEXT_CACHE_SIZE` | `200` | fetched card 父消息 / 根消息上下文缓存条目上限 |
| `LARK_CARD_CONTEXT_CACHE_TTL_MS` | `1800000` | fetched interactive card 父消息 / 根消息上下文缓存 TTL（毫秒） |
| `LARK_QUOTED_CONTEXT_MAX_DEPTH` | `4` | 传给 Codex 前最多递归补全多少层引用 / 回复消息链 |
| `LARK_QUOTED_CONTEXT_MAX_BYTES` | `12000` | 引用消息 hydration 的 UTF-8 字节预算；超出时写入显式失败标记而不是塞入过长内容 |

---

## 交互式配置

插件内置交互式配置命令，可在 Codex 中直接使用：

| 命令 | 说明 |
|------|------|
| `$lark:configure` | 查看当前配置状态（敏感信息脱敏显示） |
| `$lark:configure <app_id> <app_secret>` | 快速配置凭据 |
| `$lark:configure setup` | 完整交互式引导配置 |
| `$lark:configure doctor` | 执行安全、只读的 live 配置诊断 |
| `$lark:configure clear` | 清除所有配置 |

### `$lark:configure setup` 流程

交互式引导分 5 步，每步可选择跳过或使用默认值：

```
第 1 步：凭据
  -> LARK_APP_ID 和 LARK_APP_SECRET（已有配置时显示脱敏值，可选保留/更新）

第 2 步：运行时访问控制（可选）
  -> setup 后由 owner 通过 /access 或 manage_access_control 管理

第 3 步：CronJob（可选）
  -> LARK_CRON_TIMEZONE（新建任务的默认时区）

第 4 步：高级调优（可选）
  -> LARK_INACTIVITY_HOURS、LARK_MAX_SEARCH_RESULTS、LARK_MIN_SEARCH_SCORE、
     LARK_TEXT_CHUNK_LIMIT、LARK_QUEUE_HANDLER_TIMEOUT_MS、
     LARK_ACK_EMOJI、LARK_BOT_MESSAGE_TRACKER_SIZE、
     LARK_MAX_EPISODE_BYTES、LARK_MAX_EPISODE_FILES_PER_SCOPE、
     LARK_MAX_EPISODE_SCOPE_BYTES、LARK_CRON_SCAN_INTERVAL、
     LARK_FEISHU_API_TIMEOUT_MS、LARK_FEISHU_API_RETRY_ATTEMPTS、
     LARK_FEISHU_API_RETRY_BASE_DELAY_MS、
     LARK_DOWNLOAD_MAX_BYTES、LARK_DOWNLOAD_TIMEOUT_MS、
     LARK_IDENTITY_SESSION_MAX_ENTRIES、LARK_DEBUG_LOG、
     LARK_LOG_MAX_BYTES、LARK_LOG_MAX_FILES、LARK_LOG_ARCHIVE_RETENTION_MONTHS、
     LARK_CODEX_EXEC_TRACE_LOG、
     LARK_INBOX_MAX_AGE_HOURS、
     LARK_INBOX_MAX_BYTES、LARK_NAME_CACHE_SIZE、
     LARK_CHAT_TYPE_CACHE_SIZE、LARK_LATEST_MESSAGE_TRACKER_SIZE、
     LARK_QUOTED_CONTEXT_MAX_DEPTH、LARK_QUOTED_CONTEXT_MAX_BYTES、
     LARK_CODEX_SESSION_RETENTION_DAYS、
     LARK_CODEX_SESSION_RETENTION_SCAN_INTERVAL_HOURS、
     LARK_CODEX_SESSION_RETENTION_DRY_RUN

第 5 步：写入配置
  -> ~/.codex/channels/lark/.env
```

所有配置写入 `~/.codex/channels/lark/.env`。修改后需新开 Codex session 或重启 Codex 生效。

---

## lark-cli 集成

本插件负责：消息接收 + 记忆管理 + 直接回复工具。

lark-cli 负责：完整的飞书 API（日历、文档、表格、任务、通讯录等 21 项技能）。

安装 lark-cli 后，其技能会由 Codex 与本插件一同加载。

---

## 后台守护进程

`start.sh` 默认使用 tmux 在后台持续运行插件（需先安装 tmux）。已有 `lark` 会话时不会重复创建。创建会话不代表服务已连接成功，请查看启动输出：

```bash
# 创建后台会话
bash scripts/start.sh

# 前台调试（不需要 tmux）；--dry-run 也始终在前台执行
bash scripts/start.sh --foreground

# 查看日志
tmux attach -t lark

# 分离会话（插件继续运行）
# 按 Ctrl+B 然后按 D

# 停止
npm run stop
# 或
bash scripts/stop.sh
```

---

## 可用工具

| 工具 | 签名 | 说明 |
|------|------|------|
| `reply` | `(chat_id, text, reply_to?, files?)` | 发送文字回复，可附带图片或文件。长文本自动按段落/换行/空格分段 |
| `edit_message` | `(message_id, text, format?)` | 编辑已发送的机器人消息（支持 text 和 card_markdown 格式） |
| `react` | `(message_id, emoji)` | 对消息添加表情回复 |
| `download_attachment` | `(message_id, file_key)` | 下载消息中的附件到本地收件箱 |
| `defer_reply` | `(chat_id, reply_to?, thread_id?, marker?, reason?)` | 标记当前飞书 turn 已有意延后或无需回复，不发送可见消息 |
| `reply_doc_comment` | `(chat_id, doc_token, comment_id, content, file_type, thread_id?)` | 回复当前触发的飞书文档评论线程。仅 owner 可调用，并绑定到当前 `doc:<file_token>` turn |
| `create_doc_comment` | `(chat_id, doc_token, content, file_type, thread_id?)` | 在当前触发的飞书文档中新建顶级评论。仅 owner 可调用，并绑定到当前 `doc:<file_token>` turn |
| `save_memory` | `(type, content, reason, chat_id, thread_id?, tier?)` | 保存用户画像、会话情景或话题情景。画像写入总是针对调用者本人（v0.9.0 起）；v0.10.0 起可选 `tier` 参数（`public` / `private`，默认 `private`）决定归属哪一档 |
| `save_skill` | `(name, description, content, chat_id, thread_id?)` | 保存可复用的操作流程为全局技能。仅 owner 可用，因为技能跨用户/聊天全局可见 |
| `create_job` | `(name, type, schedule, timezone?, prompt?, content?, target_chat_id, chat_id, thread_id?)` | 创建定时任务。创建者由 session 派生，不再接受 `created_by`；`chat_id` 用于派生调用者身份并填充 `origin_chat_id`；可选 `timezone` 会写入 job 文件 |
| `list_jobs` | `(status?, chat_id, thread_id?)` | 列出当前 chat 可见的精简 job 元数据。私聊返回 caller 自己建的；群里返回 `target_chat_id` 为本群的；展示名称、稳定 ID、状态、计划、时区和执行时间，不展示 prompt/content |
| `get_job` | `(id, chat_id, thread_id?)` | 显式查看一个可见 job 的详情；仅在 caller 有权读取时返回 prompt/content |
| `update_job` | `(id, status?, schedule?, timezone?, prompt?, content?, name?, chat_id, thread_id?)` | 修改 job。仅 owner 可操作 |
| `delete_job` | `(id, chat_id, thread_id?)` | 删除 job。仅 owner 可操作 |
| `what_do_you_know` | `(chat_id, thread_id?)` | 列出 bot 存储的当前调用者 profile 条目。按可见性过滤（私聊展示 public+private，群里只展示 public）。每行附带 8 位 hash，供 `forget_memory` 使用（v0.11.0+）|
| `forget_memory` | `(chat_id, thread_id?, hash, tier?, promote_to_rule?)` | 按 hash 删除 profile 里的某行。调用者本人才能操作。可选 `promote_to_rule=true` 把本次删除沉淀为 `privacy-rules.md` 的永久规则（v0.11.0+）|
| `run_local_cli_tool` | `(tool, args?, chat_id, thread_id?)` | 可选 sandbox host-tool bridge，用于在插件宿主机运行已配置白名单的本地 CLI 能力；它是附加能力，不是外部系统操作的唯一通道。调用者身份由 `chat_id` / `thread_id` 服务端派生；参数和环境由 `local-cli-tools.json` 过滤（v1.1.0+）|
| `manage_access_control` | `(action, list?, value?, chat_id, thread_id?)` | owner-only 的运行时访问控制 list/add/remove；与 `/access` 等价，所有尝试都会写审计日志 |

---

## 环境要求

- Node.js >= 24.15.0
- Codex（已安装并可运行）
- 飞书自建应用（已启用机器人能力并配置权限）

---

## 开源协议

[Apache License 2.0](LICENSE)
L2 隐私规则位于
`~/.codex/channels/lark/runtime-config/privacy-rules.md`；本地 CLI 白名单位于
`~/.codex/channels/lark/runtime-config/local-cli-tools.json`。
