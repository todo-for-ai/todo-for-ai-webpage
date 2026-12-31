# 2027-01-01 全站可读性审查（第二轮）：句子中间的技术名词补齐

> 目标（用户原话）：「现在很多页面我都看不懂，能不能在涉及所有技术名词的地方，都有一些
> 问号的 tips 提示？我记得我们项目里边是有自己的自定义 tips 组件的。」
>
> 上一轮（[2026-12-30](2026-12-30-tips-readability-audit.md)）已把**标签位置**的术语清零，
> 但那一轮的口径只看「标签」——页面说明、引导条、空态、列表项里**句子中间**的术语它抓不到。
> 本文是第二轮：口径从「标签」扩到「句子」，数字全部由脚本/活体探针现场产出。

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
| 术语标签位置 | **119 处**（字面量 119 + 翻译表 74） | `coverage.totalHits=193` |
| 缺口 | **0** | `literalGaps=0, i18nGaps=0` |
| 族 A（Agent 与治理面） | 169 文件 / **260** 锚点 / 缺口 0 | `families.A` |
| 族 B（日常工作流） | 134 文件 / **221** 锚点 / 缺口 0 | `families.B` |
| 页面入口 | 42 个，**38 个有锚点**，4 个零锚点 | `pages.ranked` |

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
