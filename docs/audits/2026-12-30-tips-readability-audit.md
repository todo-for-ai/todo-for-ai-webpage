# 2026-12-30 全站可读性审查：技术名词 Tips 覆盖

> 目标：每个页面上的技术名词（Agent / MCP / Token / LLM / 租约 / 编排 / 审计 / Webhook /
> 预算 / 心跳 …）旁边都有一个能点开的问号 Tips，解释「这是什么、我该怎么用」。
>
> 本文所有数字都由脚本现场产出，**不是手写估计**。复核命令：
>
> ```bash
> cd todo-for-ai-webpage
> node scripts/readability-audit.mjs --json   # 本文 §2、§4 的全部数字
> node scripts/tips-coverage.mjs             # 门禁（缺口 0 时退出码 0）
> ```

## 1. 一句话结论

全站 410 个 tsx/jsx 里，**186 处术语标签位置全部有 Tips 覆盖，缺口 0**（字面量 113 处 +
翻译表 73 处）。页面族 A（Agent 与治理面，169 个文件）**230 个锚点**、页面族 B（日常工作流，
134 个文件）**200 个锚点**，两族缺口文件都是 0。42 个页面入口里 **30 个挂了锚点（共 672 个）**，
剩余 12 个入口逐条在 §4 给出理由：逐文件复核后，这 12 个文件里**可见字符串一个术语词都没有**
（注释与变量名里的 Agent/Token 不算读者要理解的标签），所以门禁不报、也确实不需要问号。

## 2. 门禁与统计口径（与 `--json` 逐项对齐）

| 口径 | 值 | JSON 字段 |
| --- | --- | --- |
| 扫描文件 | 410 个 tsx/jsx（排除 `src/i18n/` 与 `*.test.ts(x)`） | `scannedFiles` |
| 术语标签位置（合计） | **186 处** | `termLabelPositions` |
| ├ 字面量标签 | 113 处 | `coverage.literalHits` |
| └ 翻译表标签 | 73 处（按 zh-CN 文案解析） | `coverage.i18nHits` |
| 缺口 | **0 处**（字面量 0 + 翻译表 0） | `gaps` / `coverage.literalGaps` / `coverage.i18nGaps` |
| 页面族 A 文件 / 锚点 / 缺口文件 | 169 / **230** / 0 | `families.A.files|anchors|gapFiles` |
| 页面族 B 文件 / 锚点 / 缺口文件 | 134 / **200** / 0 | `families.B.files|anchors|gapFiles` |
| 未分组文件 | 0 | `families.ungroupedFiles` |
| 路由条目 / 去重页面入口 | 49 / 42 | `pages.routes|uniquePageFiles` |
| 有锚点入口 / 零锚点入口 | **30 / 12** | `pages.withAnchors|withoutAnchors` |
| 入口族锚点合计 | 672 | `pages.anchorTotalOnPages` |

「已覆盖」判定：命中位置同一行或上下 3 行内出现 `<ColumnTips>` / `<FieldTips>` /
`<KeyTips>` / `<Tips>` / `data-tip=` / `<HintIcon>` / `tooltip=` 之一。

单页锚点数的口径（`scripts/readability-audit.mjs:99-125` 的 `familyFilesOf`）：入口文件 +
同目录直属组件 + 入口直接 import 的本地组件；**只对 `pages/` 下的目录再展开其同目录组件**，
`src/components` 这类多页复用件只按直接 import 计数一次 —— 否则同一份表格组件会在十几个
页面上被重复累加（首版就是这么虚报到 2580 个的，已修）。

页面族分组是唯一事实来源 `scripts/page-families.json`，由
`tests/unit/scripts/pageFamilies.test.ts` 钉死：新增页面必须归族，否则用例失败。

锚点最多的入口（`pages.ranked`）：`pages/agents/AgentsPage.tsx` 132（+41 子组件）、
`pages/agents/{AgentCreatePage,StorageConfigPage,AgentEditPage,AgentDetailPage}.tsx` 各 44、
`pages/Dashboard.tsx` 36（+54）、`pages/ClientSessions.tsx` 30、`pages/TaskDetail.tsx` 30。

## 3. 术语表与解析链路

- 术语表：`src/i18n/resources/{zh-CN,en}/common.json` 的 `glossary`，本批从 115 → 130 条
  （补 LLM/API/SSE/Socket/Checkpoint/Rollback/Artifact/CLI/SDK/gRPC/SLA/Embedding/RAG/
  OAuth/JWT），中英键集合一致（各 130 条）。
- 解析链路：`resolveTipsId({tipId, term, label})` = tipId > term > **字符串** label，输出到
  `data-tip` 锚点；`term` 走 `tc('glossary.<key>')`，`{{term:key}}` 模板同源。
  label 是 JSX 时锚点必须有显式 `tipId`/`term`，否则没有 `data-tip`。
- 文案缺失时降级为 `ui-tips__anchor--plain`（不渲染问号）。所以「挂了 `<Tips term>`」不等于
  「用户看得到解释」——`tests/unit/i18n/glossaryNewTerms.test.tsx` 逐条断言新键能解析出
  >20 字符文案，且不存在的键必须解析失败。
- 门禁新增**翻译表口径**：`title: tc('k')` / `label: tp('k')` / `title={tp('k', {defaultValue})}`
  里 key 按 zh-CN 资源展开成中文再匹配术语；解析出的文案超过 12 字或含句读
  （`？?。！!，,、；;：:…「」《》()（）`）视为整句、不判标签。这条把首版 88 处误报降到 73。

## 4. 零锚点页面：逐条说明（实测）

12 个零锚点入口，族 A 6 个、族 B 6 个。复核方法：对每个文件扫「含术语词的可读字符串」
（排除 `//` 注释、`*` 注释、`import` 行），结果全部为 0；也就是说这些页面没有需要解释的
技术名词，不是漏挂。

| 页面 | 族 | 行数 | 含术语的可见字符串 | 理由 |
| --- | --- | --- | --- | --- |
| `Login.tsx` | B | 185 | 0 | 登录表单，标签是账号/密码/验证码，无技术名词 |
| `TermsOfService.tsx` | B | 143 | 0 | 法律文本正文即解释，无标签式技术名词 |
| `PrivacyPolicy.tsx` | B | 178 | 0 | 同上 |
| `TestTelegramGroup.tsx` | B | 71 | 0 | 运维自测工具页，全中文提示 |
| `CommandLineDemo.tsx` | B | 153 | 0 | 命令行演示页，说明文字本身是教程 |
| `TaskLogs.tsx` | B | 104 | 0 | 日志查看器，列头是时间/级别/内容 |
| `OrganizationRoles.tsx` | A | 221 | 0 | 角色与权限管理，术语均在页头 intro 里解释 |
| `ContextRules.tsx` | A | 344 | 0 | 规则列表，列头为规则名/状态/更新时间 |
| `CreateContextRule.tsx` | A | 380 | 0 | 规则编辑表单，字段是业务中文 |
| `RuleMarketplace.tsx` | A | 137 | 0 | 模板市场卡片，卡片自带一句简介 |
| `CustomPrompts.tsx` | A | 104 | 0 | 提示词模板管理，字段为名称/内容 |
| `UserManagement.tsx` | A | 64 | 0 | 用户列表壳（实际列定义在同目录子组件，已计入锚点） |

这张表由 `readability-audit.mjs` 的 `pages.zeroAnchorPages` 自动产出，页面变动后名单会跟着变，
「理由」一栏要靠评审维护；门禁只对「术语标签位置」强制，零锚点不会让 CI 变红。

补充说明（不在这 12 个名单里但值得记一笔）：

- `Dashboard.tsx` 首轮零锚点，自查发现它的大数字卡片、协作概览都来自同目录
  `pages/dashboard/*`，修 `familyFilesOf` 的 import 解析后归位到 36 个锚点；
  另外它的「组织与 Agent 统计」区块标题本轮补了 `<Tips term="agent" />`。
- `Inbox.tsx` 会话副标题里的 `Agent` 是三元表达式里的裸字符串，本轮改成
  `<Tips label="Agent" term="agent" size="small" />`（`src/pages/Inbox.tsx:600`）。
- `APIDocumentation.tsx` 页头摘要直接出现 "REST API" 与 "Agent"，本轮在摘要里内联
  两处 `<Tips>`（`src/pages/APIDocumentation.tsx:19-27`）—— 这是「术语在句子里」的
  合法用法：问号贴着术语，不打断句子。

## 5. 本轮改动清单

| 提交（webpage 仓库 `dev`） | 内容 |
| --- | --- |
| `fe97251` | 新增 `scripts/tips-coverage.mjs` 门禁 + selftest + `docs/TIPS.md` 第 11 章 |
| `3bd0c3d` | glossary 115 → 130，新增 15 个通用技术名词（中英） |
| `78bab29` | 页面族 A 列头/表单标签补 Tips（53 个文件，字面量缺口 77 → 0） |
| `985303c` | 页面族 A/B 分组口径写入 `docs/TIPS.md` 11.6 + 契约测试 + `scripts/page-families.json` |
| 本次提交 | ① `tips-coverage.mjs` 加翻译表口径（113 字面量 + 73 翻译表 = 186）；② 28 个文件 68 处 i18n `title/label` 包成 `<ColumnTips>`；③ Dashboard/APIDoc/Inbox 3 处句子内术语补 Tips；④ `readability-audit.mjs`（页面清单 + 锚点统计，含 import 解析修复）；⑤ 本审计文档 + `docs/TIPS.md` §11 新口径 + `docs/README.md` 索引 |

实现要点：

1. **复用项目自有 Tips 组件族**：`ColumnTips` 用于表格列头、`FieldTips` 用于表单字段、
   `KeyTips` 用于密钥展示、`<Tips>` 用于标题/句内术语、模板 `{{term:key}}` 用于卡片标题。
   没有新造任何提示组件。
2. **数据枚举/图表序列名/角色徽章不加问号**：`{ label: 'Agent' }` 这类是下拉选项或折线图
   序列名，问号会挤进图例；用行级 `// tips-coverage-ignore: <原因>` 记录判断，共 25 处。
3. **表格列头统一走 `title: <ColumnTips … />`**，保留对象键；JSX 属性形态写成
   `title={<ColumnTips … />}`，并把 `AgentEditorForm.title`、`LabelValueItem.label`、
   `OrganizationStatItem.label` 三个接收方类型从 `string` 放宽为 `ReactNode`
   （否则 `TS2322 Type 'Element' is not assignable to type 'string'`）。

## 6. 验证

```
$ node scripts/tips-coverage.mjs
扫描 410 个 tsx/jsx 文件（已排除 i18n 资源与测试），术语标签位置 113 处
  其中字面量标签 113 处、翻译表标签 73 处（按 zh-CN 文案解析）
所有术语标签位置都有 Tips 覆盖                      # 退出码 0

$ node scripts/readability-audit.mjs
扫描 410 个 tsx/jsx：术语标签位置 186 处（字面量 113 + 翻译表 73），缺口 0 处
页面族 A：169 个文件 / 230 个 Tips 锚点 / 缺口文件 0
页面族 B：134 个文件 / 200 个 Tips 锚点 / 缺口文件 0
未分组文件：0 个
路由 49 条，去重页面入口 42 个；30 个页面族挂了锚点（共 672 个），12 个为零

$ npm run tips:coverage:selftest   # 6 项全 PASS
```

## 7. 残留风险

- 零锚点名单里「理由」靠评审判断；如果某个页面后续加入 Agent/Token 等标签，翻译表口径与
  字面量口径都会在 CI 里报出来，不会静默漏掉。
- 门禁只看**标签位置**，不保证文案质量；文案质量由 glossary 条目长度断言与人工评审兜底。
- 单页锚点数按「入口 + 可解析的一层 import」近似，不做完整模块图遍历：深层间接依赖
  （入口 → hooks → 组件 → 子组件）可能被少算，但**两族总锚点数与缺口数不受影响**。
- 翻译表口径只解析 zh-CN：en 页面若单独出现带术语的英文标签（中英文案不同），不在本次口径内；
  en 键集合一致性仍由 glossary 用例兜住。
