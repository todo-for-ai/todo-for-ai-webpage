# 2027-01-01 全站可读性审查（第二轮）：句子中间的技术名词补齐

> 目标（用户原话）：「现在很多页面我都看不懂，能不能在涉及所有技术名词的地方，都有一些
> 问号的 tips 提示？我记得我们项目里边是有自己的自定义 tips 组件的。」
>
> 上一轮（[2026-12-30](2026-12-30-tips-readability-audit.md)）已把**标签位置**的术语清零，
> 但那一轮的口径只看「标签」——页面说明、引导条、空态、列表项里**句子中间**的术语它抓不到。
> 本文是第二轮：口径从「标签」扩到「句子」，数字全部由脚本/活体探针现场产出。
> 第三轮收尾（活体复测残留 40 → 2）见 [§10](#10-第三轮收尾2027-01-01-晚活体复测残留-40--2)。

## 1. 一句话结论

新增行内术语组件 `TermText`（复用既有 `Tips`，不新造平行组件），把 **12 个页面入口**
（含 mcp-installation / command-center / workflows / personal-agent / settings /
organizations / context-rules / rule-marketplace / projects / inbox / dashboard / tasks）
说明文案里的裸术语补齐问号。活体浏览器探针的「正文区裸术语」计数 **34 → 0**，
零锚点页面 **12 → 4**，`tips:coverage` 缺口仍为 **0**。

## 2. 为什么要第二轮（第一轮的口径盲区）

| 口径 | 抓什么 | 抓不到什么 |
| --- | --- | --- |
| `scripts/tips-coverage.mjs` | `title`/`label` 后紧跟的术语字面量、翻译表 key | 句子中间的术语（「Agent 会接手执行」里的 Agent） |
| `scripts/readability-audit.mjs` | 上述 + 页面锚点计数 | 同上 |

2026-12-30 那一轮 `tips:coverage` 缺口已经 0，但真实浏览器探针显示正文仍有 34 处裸术语，
分布于：mcp-installation 13、workflows 7、personal-agent 7、command-center 3、
organizations 2、dashboard/tasks 各 1。这就是本轮（2027-01-01）的动因。

## 3. 行内模式怎么实现的（复用 Tips，不新造组件）

`src/components/common/TermText.tsx`：

- 渲染时对每段术语调用既有 `<Tips label={词} term={glossaryKey} size="small" />`，
  **锚点仍是 Tips 自己写的 `data-tip` / `data-tip-term`**，hover 出的是 `common:glossary.*` 文案；
- `DEFAULT_TERM_ALIASES`（`TermText.tsx:23-60`）把常见写法映射到 glossary 键
  （Agent/个人代理/Personal Agent → `agent`、Cron → `triggerCron`、OpenClaw → `openclaw`、
  权限 → `permission`、角色 → `role`、自定义提示词 → `customPrompt` …）；
- 拉丁词整词匹配（`\b…\b`），中文词子串匹配；**每个术语只标注每段文案的首次出现**；
- glossary 没有对应条目时**保持原文**，不产生空锚点、不静默吞字；
- `only` 白名单让调用方只标自己关心的词，避免满屏问号；
- 抽出纯函数 `splitTermText(text, terms, hasGlossary)` 供单测直接断言。

单测：`tests/unit/components/termText.test.tsx`（7 用例，句中出现 MCP + Agent 断言
2 个 `[data-tip]`、`data-tip-term` 顺序 `mcp`/`agent`、hover 出 glossary 文案）。

审计口径同步：`scripts/readability-audit.mjs` 的 `ANCHOR_RE` 把 `TermText` 计入锚点
（它内部走 Tips，确实是问号锚点），否则含 TermText 的页面会被误判为零锚点。

## 4. 门禁与统计（现场产出，与 `--json` 逐项对齐）

```bash
cd todo-for-ai-webpage
node scripts/tips-coverage.mjs             # 术语标签门禁
node scripts/readability-audit.mjs --json  # 锚点/零锚点页面
```

| 口径 | 值 | 来源 |
| --- | --- | --- |
| 扫描文件 | 411 个 tsx/jsx | `tips-coverage` |
| 术语标签位置 | **122 处**（字面量 122 + 翻译表 76） | `coverage.totalHits=198` |
| 缺口 | **0** | `literalGaps=0, i18nGaps=0` |
| 族 A（Agent 与治理面） | 169 文件 / **293** 锚点 / 缺口 0 | `families.A` |
| 族 B（日常工作流） | 134 文件 / **256** 锚点 / 缺口 0 | `families.B` |
| 页面入口 | 42 个，**38 个有锚点**，4 个零锚点 | `pages.ranked`（页面级锚点合计 846） |

（第二轮收尾时是 119 处 / 193 总命中、族 A 260、族 B 221；第三轮见 §10。）

活体探针口径（Chromium 遍历真实渲染页面，排除侧栏/导航、Tips 锚点自身、`pre`/`code`/
Monaco，同一术语每页只计一次）：

| 页面 | 改前 bodyBare | 改后 bodyBare | 改后锚点 |
| --- | --- | --- | --- |
| mcp-installation | 13 | **0** | 19 |
| workflows | 7 | **0** | 9 |
| personal-agent | 7 | **0** | 13 |
| command-center | 3 | **0** | 19 |
| organizations | 2 | **0** | 11 |
| settings | 2 | **0** | 8 |
| context-rules | 0 | 0 | 4 |
| rule-marketplace | 0 | 0 | 2 |
| projects | 0 | 0 | 13 |
| inbox | 0 | 0 | 3 |
| dashboard | 1 | **0** | 3 |
| tasks | 1 | **0** | 3 |
| **合计** | **34** | **0** | 107 |

## 5. 零锚点页面：12 → 4（逐条理由）

剩余 4 个入口经复核确实没有需要解释的术语（登录表单、法律文本、运维自测页）：

| 页面 | 族 | 理由 |
| --- | --- | --- |
| `Login.tsx` | B | 登录表单：账号/密码/验证码，无技术名词 |
| `TermsOfService.tsx` | B | 法律文本，正文自带解释 |
| `PrivacyPolicy.tsx` | B | 同上 |
| `TestTelegramGroup.tsx` | B | 运维自测工具页，全中文提示 |

本轮从名单里**清出**的 8 个（改了文案或补了术语后有了锚点）：

| 页面 | 本轮改动 |
| --- | --- |
| `TaskLogs.tsx` | 标题 `Task Logs #N` → `<Tips label="任务日志" term="task" /> #N` |
| `CommandLineDemo.tsx` | 页头英文说明改为中文 + `<TermText>`（命令行/CLI） |
| `OrganizationRoles.tsx` | summary 加 `<TermText only={['role','permission']}>` |
| `CreateContextRule.tsx` | intro.description 加 `<TermText only={['contextRule','agent']}>` |
| `CustomPrompts.tsx` | summary + intro.description 加 `<TermText only={['customPrompt','task']}>` |
| `UserManagement.tsx` | summary 加 `<TermText only={['role','permission']}>` |
| `ContextRules.tsx` | 上一轮已接（页头 summary + intro） |
| `RuleMarketplace.tsx` | 上一轮已接（页头 summary） |

## 6. 改动清单（文件级）

- 新增：`src/components/common/TermText.tsx`、`tests/unit/components/termText.test.tsx`。
- 导出：`src/components/common/index.ts`（`TermText` / `splitTermText` / `DEFAULT_TERM_ALIASES` / 类型）。
- glossary：`src/i18n/resources/zh-CN/common.json` 与 `en/common.json` 各 +1（`openclaw`，
  两边 131/131 键一致）。
- 页面接线：`MCPInstallation.tsx`（页签、Alert、列表项）、`CommandCenter.tsx`、
  `command-center/AgentMonitorCard.tsx`（含 `Agent#undefined` → 名称兜底 + TermText）、
  `command-center/PRApprovalsCard.tsx`、`command-center/CommandCenterCollabCard.tsx`、
  `command-center/CommandCenterModals.tsx`、`Settings.tsx`、`ContextRules.tsx`、`Inbox.tsx`、
  `Workflows.tsx` + `workflows/WorkflowTemplatesCard.tsx` + `workflows/WorkflowDefinitionsCard.tsx`
  + `workflows/ScheduledTriggersCard.tsx`、`RuleMarketplace.tsx`、`projects/ProjectsHeader.tsx`、
  `Organizations.tsx`、`PersonalAgent.tsx` + `personal-agent/ProfileCard.tsx` +
  `personal-agent/PeersCard.tsx`、`dashboard/WorkbenchShell.tsx`、`CustomPrompts.tsx`、
  `UserManagement.tsx`、`OrganizationRoles.tsx`、`CreateContextRule.tsx`、`TaskLogs.tsx`、
  `CommandLineDemo.tsx`、`components/AdminLLMConfig.tsx`、
  `components/NotificationChannelManager.tsx`（description 类型 `string` → `ReactNode`）、
  `components/ProjectDetail/GovernanceTab.tsx`（`agent #id` → `Agent <id 前 8 位>`）。
- 门禁：`scripts/readability-audit.mjs` 的 `ANCHOR_RE` 增加 `TermText`。

## 7. 复核命令与期望输出

```bash
cd todo-for-ai-webpage
npx tsc -b                              # 0 错误
npm test                                # 621 passed
npm run build                           # tsc -b && vite build 通过
node scripts/tips-coverage.mjs          # 「所有术语标签位置都有 Tips 覆盖」
node scripts/readability-audit.mjs --json | grep -o '"zeroAnchorPages":.*'  # 4 个入口
```

## 8. 生产验收（2027-01-01 发布后实测）

发布：父仓库 `bash scripts/deploy-prod.sh --target=frontend`，产物取自 `todo-for-ai-webpage origin/main` 快照
（`git archive origin/main` → `npx vite build`），因此验收对象就是已推送的 main。

| 检查 | 实测值 |
| --- | --- |
| 线上 index.html 主包 | `assets/index-o-nq0IPZ.js`（脚本 `LIVE_BUNDLE` 比对通过） |
| 线上 JS md5 vs 本次构建 md5 | `692bf9e1209af62c9eab78d208677f6f`（一致，脚本第 248–250 行判定） |
| 线上主包含行内标注实现 | `grep -c "ui-term-text" prod-index.js` = 1；`grep -c "MCP（Model Context Protocol）"` = 2 |
| 公网 API health | `healthy` |
| 线上冒烟（真实 Chromium，14 页） | `SMOKE_BASE_URL=https://todo.myaigchub.cn npm run smoke:pages` → 14/14 ok，无 `pageerror` |
| 行内问号 hover（mcp-installation） | `.ui-term-text [data-tip]` 首个锚点 `term=mcp`，tooltip 可见、74 字，正文以「MCP（Model Context Protocol）：AI 助手与外部工具通信的标准协议」开头 |
| 行内问号 hover（settings） | `term=apiToken`，tooltip 可见、60 字，正文以「API Token：程序化访问平台 API 的凭证」开头 |
| 行内问号 hover（command-center） | `term=agent`，tooltip 可见、82 字，正文以「AI Agent（智能体）：接入平台的 AI 编程助手」开头 |

三页线上正文裸术语（口径同 §4：问号锚点自身、`.ui-term-text` 覆盖段、下拉/代码块均不计）：

| 页面 | 锚点 | 其中行内问号 | 被 TermText 接管、改版前会算裸词的术语数 | 线上剩余裸术语 |
| --- | --- | --- | --- | --- |
| `mcp-installation` | 19 | 13 | 18 | 0 |
| `settings` | 8 | 3 | 6 | 0 |
| `command-center` | 19 | 6 | 4 | 0 |

复核命令（脚本在仓库外临时目录，用完即删；`executablePath=/usr/bin/chromium-browser`，
guest 登录取 `/todo-for-ai/api/v1/auth/login/guest` 302 里的 `access_token`）：

```bash
SMOKE_BASE_URL=https://todo.myaigchub.cn npm run smoke:pages   # 14/14 ok
# 线上探针：统计每页 [data-tip] / .ui-term-text [data-tip]，hover 首个行内锚点断言 .ant-tooltip-inner 非空
node /tmp/tfa-live-audit/probe-prod.cjs
```

## 9. 残留风险

- `TermText` 只标**首次出现**，同段重复出现的术语不再带问号（这是有意的，避免满屏问号）；
  若读者跳读到后半句，需要回看第一处。
- `only` 白名单由调用方决定，新增文案若忘了传参会退回完整别名表匹配，可能比预期标得多。
- 探针口径按「术语每页计一次」统计，数字用于横向对比，不等于绝对出现次数。
- 零锚点的 4 个页面由评审维护理由；门禁只强制「术语标签位置」，零锚点不会让 CI 变红。

## 10. 第三轮收尾（2027-01-01 晚）：活体复测残留 40 → 2

第二轮发布后用活体探针重扫 30 个路由，仍有 9 个路由残留 40 项裸词（Agent 列表页、
协作页、集成页、收件箱、通知、档案页、上下文规则创建页、变量文档、自定义提示词）。
本轮按「先改源码、再复测、词条不够就补 glossary」的顺序收口。

### 10.1 改动清单

| 文件 | 改动 |
| --- | --- |
| `src/pages/agents/AgentsPage.tsx` | 列表标题 `<TermText only={['agent']}>`；「Agent」列头改 `ColumnTips term="agent"`、「能力」列头改 `ColumnTips term="agentCapability"`、「操作」列头 `ColumnTips`；行内 Agent 显示名包 `TermText` |
| `src/pages/agents/agentsTableColumns.tsx` | 协作页名称列 `<Text strong>` 与描述列都包 `TermText`（库里返回的 `name` / `description` 由此接管） |
| `src/pages/agents/components/AgentEditorForm.tsx` | 表单描述行包 `TermText only={['agent']}` |
| `src/pages/Integrations.tsx` | 「通用 Webhook」卡片标题 `only={['webhook']}`、描述 `TermText`（整段）、“出站 Webhook”页签标签 |
| `src/pages/Profile.tsx` | 「API Token」页签标签 `only={['apiToken']}` |
| `src/pages/CreateContextRule.tsx` | 面包屑「全局上下文规则」`only={['contextRule']}` |
| `src/pages/VariableDocs.tsx` | 示例说明与「使用说明」第 4 条包 `TermText only={['contextRule']}` |
| `src/pages/inbox/InboxConversationList.tsx` | 会话名 `peer.display_name` 包 `TermText only={['agent']}` |
| `src/pages/inbox/InboxMessageList.tsx` | 气泡 meta 的 sender 显示名包 `TermText`（消息正文属用户数据，**不标**） |
| `src/pages/Notifications.tsx` | 通知标题与正文包 `TermText` |
| `src/pages/Inbox.tsx` | 会话头部显示名包 `TermText` |
| `src/components/common/TermText.tsx` | 别名表补 `HTTP → http`、`JSON → json` |
| `src/i18n/resources/{zh-CN,en}/common.json` | glossary 各 +2（`http`、`json`），两边键数仍一致 |
| `tests/unit/pages/inbox.test.tsx` | 断言的整名 `Coder Agent` 改子串 `Coder`（TermText 会把「Agent」拆成独立问号锚点） |

### 10.2 活体复测（发布 `index-rbmLu2PG.js` 后，30 路由）

| 指标 | 第二轮发布后 | 本轮发布后 |
| --- | --- | --- |
| 有裸词的路由 | 9 | **2** |
| 裸词条目合计 | 40 | **2** |
| 页面锚点合计 | 283 | 283（本轮新增锚点集中在 agents/协作/inbox 行内） |

`agents`、`agents/create`、`agent-collaboration`、`integrations`、`context-rules/create`、
`variable-docs`、`profile`、`notifications` **全部降到 0**。

剩余 2 项及理由（**不再处理**）：

| 页面 | 残留 | 理由 |
| --- | --- | --- |
| `inbox` | `欢迎使用统一站内信！你可以在这里和真实用户、Agent 以及其他工作区成员保持异步沟通。` | 它是站内信**首条种子消息的正文**（线上库里的用户数据，渲染在 `div.inbox-bubble-content`），前端不可篡改也不该包问号 |
| `custom-prompts` | 模板样例里的 `使用MCP工具连接到Todo系统…` | 代码样例口径不标（`pre`/代码块内的提示词模板原样输出） |

另有两类「看起来是裸词、其实是后端运行数据」的条目，本轮已在**渲染点**用 `TermText`
接管（`Guest User 的 Personal Agent` 来自 agent 表 `display_name` / inbox 消息 sender，
`来自 … 的站内信` 由 `api/inbox_service.py:690` 拼模板）：源码侧已无遗漏，若库里数据改词，
渲染处仍会自动标注。

### 10.3 生产验收

| 检查 | 实测值 |
| --- | --- |
| 父仓发布 commit | `aa1a6bb1 merge: dev → main（webpage 子模块指针到 14350ab）` |
| 线上 index.html 主包 | `assets/index-rbmLu2PG.js` |
| 线上 JS md5 与本地构建一致 | `876e2e0d7413d96852376b0e3ab8c5f7` |
| 镜像清理保护 | `CHECK_OK 运行中容器引用的 21 个镜像引用全部仍在` |
| 公网 API health | `healthy` |
| 门禁 | `tsc -b` 0 错误；`vitest` 81 文件 / 621 通过；`tips-coverage` 122+76 处全覆盖；`arch:audit` PASS |

