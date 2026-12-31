# Tips 组件使用文档

> 适用仓库：todo-for-ai-webpage。组件源码：`src/components/common/Tips.tsx`、`TipsRich.tsx`、`TipsTemplate.tsx`。
> 全站统一使用 `Tips` 替代零散的 `antd Tooltip + QuestionCircleOutlined`。

## 目录

- [能力概览](#能力概览)
- [1. 基础用法](#1-基础用法)
- [2. 结构化提示](#2-结构化提示)
- [3. 富文本与任意 ReactNode](#3-富文本与任意-reactnode)
- [4. 模板简写（推荐）](#4-模板简写推荐)
- [5. 自定义组件与渲染函数](#5-自定义组件与渲染函数)
- [6. 触发行为与通用 Props](#6-触发行为与通用-props)
- [7. 渲染优先级与行为说明](#7-渲染优先级与行为说明)
- [8. 兼容旧组件](#8-兼容旧组件)
- [9. 稳定锚点与字段级封装](#9-稳定锚点与字段级封装)
- [10. 文档与代码约定](#10-文档与代码约定)

## 能力概览

`Tips` 支持以下调用方式：

1. **术语表提示**：`term` 或模板 `{{term:key}}`，复用 `common.json` 的 `glossary` 术语解释
2. **结构化提示**：`title` / `content` / `items` / `example` / `action` / `note` / `link` / `shortcut`
3. **富文本与任意 ReactNode**：`content` / `overlay` 传 JSX，或组合富文本基础组件
4. **轻量模板简写**：`template` + `vars`，推荐默认使用
5. **自定义组件 / 渲染函数**：`render` / `overlay` / `content` 直接传组件或函数，自带上下文与 `data`
6. **外观与行为控制**：`label`、`size`、`tone`、`placement`、`trigger`、`disabled`、`maxWidth`、`children`

## 1. 基础用法

### 1.1 术语表提示

```tsx
import { Tips } from '@/components/common'

// 仅问号，按 common.json → glossary.agent 解析解释
<Tips term="agent" />

// 文本标签 + 问号
<Tips label="在线状态" term="agentStatus" />

// 术语 + 模板混排（见模板章节）
<Tips template="{{term:agent}}" />
```

### 1.2 直接文本说明

```tsx
<Tips content="当前工作区的 Agent 总数。" />
<Tips label="Total" content="当前工作区的 Agent 总数。" />
```

### 1.3 包裹任意触发元素

提供 `children` 时不渲染问号图标，只给触发元素附加提示：

```tsx
<Tips content="点击创建新的 Agent。">
  <Button>创建</Button>
</Tips>
```

### 1.4 便捷别名

`TipsLabel` 等价于 `<Tips label={label} ... />`：

```tsx
<TipsLabel label="在线状态" term="agentStatus" size="small" />
```

## 2. 结构化提示

适合需要分块说明、包含示例、注意事项与文档链接的场景：

```tsx
<Tips
  label="工作区"
  title="工作区是什么？"
  content="工作区用于隔离不同项目下的 Agent、任务与审批数据。"
  items={[
    { label: '默认工作区', desc: '新安装自动创建' },
    { label: '多工作区', desc: '按团队或项目拆分' },
  ]}
  example="切换到「支付系统」工作区后，只看到该项目的 Agent。"
  action="在右上角下拉框中选择或新建工作区。"
  note="切换工作区会刷新当前页面的列表数据。"
  link={{ label: '查看工作区文档', href: '/docs/workspaces' }}
  shortcut="⌘ + K"
  tone="info"
/>
```

| 字段 | 说明 |
| --- | --- |
| `title` | 标题，可与 `shortcut` 同行显示 |
| `content` | 正文，支持任意 ReactNode；同时提供 `term` 时 `content` 优先 |
| `items` | 要点列表，元素可为 `{ label?, desc }` 或任意 ReactNode |
| `example` | 示例区块（固定标签「示例」） |
| `action` | 使用方式区块（固定标签「怎么用」） |
| `note` | 注意事项区块（固定标签「注意」） |
| `link` | 文档链接 `{ label?, href }`，默认文案「查看文档」，新窗口打开并带 `noopener noreferrer` |
| `shortcut` | 快捷键展示（渲染为 `<kbd>`） |
| `tone` | 弹层色调：`neutral` / `muted` / `info` / `success` / `warning` / `danger` |

## 3. 富文本与任意 ReactNode

### 3.1 content / overlay 传入 JSX

```tsx
<Tips
  label="说明"
  content={
    <span>
      <strong>加粗</strong> <em>斜体</em>{' '}
      <span style={{ color: '#1677ff' }}>蓝色文本</span>
    </span>
  }
/>

// overlay 传入完整 JSX，渲染完整弹层内容
<Tips label="自定义" tone="info" overlay={<MyTipContent />} />
```

### 3.2 富文本基础组件

`Tips` 同时导出以下组件，可组合进 `overlay`、`content` 或自定义组件：

| 组件 | 用途 | 常用 props |
| --- | --- | --- |
| `TipsTitle` | 标题 | `level`（1–3）、`tone`、`color`、`icon` |
| `TipsText` | 文本 | `tone`、`color`、`size`（`xs` / `sm` / `md` / `lg`）、`bold`、`italic`、`underline`、`code`、`as` |
| `TipsSection` | 带小标题的分区 | `title`、`icon`、`tone` |
| `TipsList` | 列表 | `items`（`{ label, desc, tone }` 或 ReactNode）、`ordered`、`compact` |
| `TipsKeyValue` | 键值对 | `rows`（`{ label, value, tone }`）、`columns` |
| `TipsCallout` | 提示块 | `tone`、`title`、`icon` |
| `TipsBadge` | 行内小标签 | `tone`、`icon` |
| `TipsCode` | 行内 / 块级代码 | `block` |
| `TipsDivider` | 分隔线 | `label` |
| `TipsColumns` | 多列布局 | `columns`（2 / 3） |
| `TipsLink` | 安全外链 | `href`、`external`（默认 `true`）、`tone` |

示例：

```tsx
<Tips
  label="自定义"
  tone="warning"
  overlay={
    <div>
      <TipsTitle level={2} tone="success">团队协作说明</TipsTitle>
      <TipsText bold>默认加粗文本</TipsText>
      <TipsText italic color="#1677ff">斜体蓝色文本</TipsText>
      <TipsList items={[
        { label: '要点 A', desc: '说明 A', tone: 'info' },
        '普通要点',
      ]} />
      <TipsCallout tone="warning" title="注意">调用前请确认</TipsCallout>
    </div>
  }
/>
```

## 4. 模板简写（推荐）

大多数提示只需一行字符串，不必手写 JSX 或引入富文本组件。

### 4.1 示例

```tsx
// 行内短提示
<Tips label="状态" template="**在线状态**：表示 Agent 是否在线。" />

// 多行模板（标题 / 列表 / 提示块自动排版）
<Tips
  label="协作中心"
  tone="info"
  template={[
    '## 协作中心看什么？',
    '把多个 Agent 的**运行状态**、**任务进度**与**人工审批**集中在一页。',
    '- **Agent 状态**：查看在线、忙碌或异常',
    '- **任务监控**：追踪执行进度与耗时',
    '> [warning] **不会自动放行**：*高风险操作会等待人工决定。*',
  ].join('\n')}
/>

// 变量插值（vars 支持字符串、数字、布尔或 ReactNode）
<Tips label="预算" template="当前已用 **{{used}}** / {{total}}" vars={{ used: 3, total: 10 }} />

// i18n 术语：从 common.json → glossary.<key> 解析，可与模板内容混排
<Tips template="{{term:agent}}" />
<Tips label="状态" template="**状态说明**：{{term:agentStatus}}" />
```

### 4.2 语法表

| 语法 | 渲染结果 |
| --- | --- |
| `# 标题` / `## 标题` / `### 标题` | `TipsTitle`（对应 1 / 2 / 3 级） |
| `- 项` / `* 项` | 无序列表（`TipsList`） |
| `1. 项` | 有序列表 |
| `> 内容` | info 提示块 |
| `> [success]` / `[warning]` / `[danger]` | 指定色调的提示块 |
| `! 内容` | warning 提示块 |
| `!! 内容` | danger 提示块 |
| `---` | 分隔线 |
| ```` ```多行代码``` ```` | 块级代码 |
| `**加粗**` | 加粗 |
| `*斜体*` | 斜体 |
| `` `行内代码` `` | 行内代码 |
| `[文本](链接)` | 链接 |
| `{{变量名}}` | 从 `vars` 插值 |
| `{{term:术语键名}}` | 从术语表解析 |

### 4.3 解析规则

- 链接仅允许 `http(s)://`、`mailto:`、站内路径（`/` 或 `#` 开头），其余协议（如 `javascript:`）降级为纯文本。
- 按行解析：连续普通文本行合并为一段（保留换行），空行分隔段落。
- 未知变量保留原始占位符 `{{name}}`；未知术语保留原始占位符 `{{term:key}}`。
- `vars` 可传入 `'term:xxx'` 键覆盖内置术语解析结果。
- 需要交互控件、复杂布局或复用组件时，再改用 `content` / `overlay` / `render`。

### 4.4 独立模板渲染

```tsx
import { TipsTemplate, renderTipsTemplate } from '@/components/common'

<TipsTemplate template="**提示**：{{msg}}" vars={{ msg: '内容' }} />

const node = renderTipsTemplate('## 小标题\n正文')
```

## 5. 自定义组件与渲染函数

适合需要复用、读取业务数据或使用 hooks 的提示内容。

### 5.1 示例

```tsx
import type { TipsRenderContext } from '@/components/common'
import { Tips, TipsText, TipsTitle } from '@/components/common'

function BudgetTip({ title, data }: TipsRenderContext) {
  const used = (data as { used?: number } | undefined)?.used ?? 0
  return (
    <div>
      <TipsTitle level={2}>{title}</TipsTitle>
      <TipsText>已使用 {used} 次</TipsText>
    </div>
  )
}

<Tips label="预算" title="本月预算" render={BudgetTip} data={{ used: 3 }} />
<Tips label="说明" overlay={BudgetTip} data={{ used: 3 }} />   // 渲染完整弹层
<Tips label="说明" content={BudgetTip} />                     // 仅替换正文区域
<Tips label="说明" render={(ctx) => <span>当前色调：{ctx.tone}</span>} />
```

### 5.2 支持的组件形态

- 函数组件 / 类组件
- 渲染函数 `(ctx: TipsRenderContext) => ReactNode`
- `React.memo` / `React.forwardRef` / `React.lazy` 包装后的组件对象
- 普通 JSX 元素（按 ReactNode 渲染）

可用 `isTipsRenderer(value)` 判断一个值是否会被当作自定义渲染器。

### 5.3 TipsRenderContext

自定义组件 / 渲染函数会收到以下字段：

| 字段 | 说明 |
| --- | --- |
| `label` | 触发区文本标签 |
| `title` | 结构化标题 |
| `content` | 正文（按 `term` 解析后的结果或原始 `content`；`content` 本身为组件时为 `undefined`） |
| `term` | 原始术语键名 |
| `tone` | 最终生效的色调 |
| `items` | 结构化要点列表 |
| `example` | 示例 |
| `action` | 使用方式 |
| `note` | 注意事项 |
| `link` | 链接 |
| `shortcut` | 快捷键 |
| `data` | 调用方通过 `data` 透传的任意业务数据 |

## 6. 触发行为与通用 Props

### 6.1 Props 表

| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `term` | `string` | - | 术语表键名（`common.json` → `glossary.<term>`） |
| `title` | `ReactNode` | - | 结构化标题 |
| `content` | `TipsContent` | - | 正文，支持 ReactNode 或自定义组件 / 渲染函数 |
| `overlay` | `TipsContent` | - | 完整自定义弹层内容，支持 ReactNode 或自定义组件 / 渲染函数 |
| `template` | `string` | - | 轻量模板字符串 |
| `vars` | `TipsTemplateVars` | - | 模板变量表；可传 `'term:xxx'` 覆盖术语解析 |
| `render` | `TipsRenderer` | - | 自定义完整内容渲染器，优先级最高 |
| `data` | `unknown` | - | 透传给自定义组件 / 渲染函数的业务数据（`ctx.data`） |
| `tone` | `TipsTone` | `'neutral'` | 弹层色调 |
| `tipId` | `string` | 按 `term` / 字符串 `label` 派生 | 稳定锚点 id，写到触发元素 `data-tip` |
| `label` | `ReactNode` | - | 显示在问号前的文本标签 |
| `children` | `ReactNode` | - | 自定义触发元素；提供后不渲染问号图标 |
| `size` | `'default' \| 'small'` | `'default'` | 问号尺寸 |
| `placement` | antd `TooltipProps['placement']` | `'top'` | 弹层位置 |
| `trigger` | antd `TooltipProps['trigger']` | `['hover', 'focus']` | 触发方式 |
| `disabled` | `boolean` | `false` | 为 `true` 时只渲染触发元素，不包装 Tooltip |
| `maxWidth` | `number` | `380` | 弹层最大宽度 |
| `className` | `string` | - | 附加到弹层内容容器的类名 |
| `contentClassName` | `string` | - | 自定义内容区域附加类名 |
| `ariaLabel` | `string` | 回退 `title` / `label` / `'查看说明'` | 问号按钮的无障碍名称 |

### 6.2 行为说明

- 所有内容字段都为空时不渲染 Tooltip，直接返回 `children`（或空）。
- 弹层默认支持 hover 与 focus 触发，问号图标可键盘聚焦。
- `disabled` 时不渲染 Tooltip，仅返回触发元素。
- 弹层圆角 ≤ 8px、无紫色主强调色，遵循全站 UI 约束。
- 零外部 CDN / 字体 / 脚本请求。

## 7. 渲染优先级与行为说明

内容来源按以下优先级生效（高 → 低）：

```
render > overlay > template > content / 结构化 props
```

- 传入 `template` 时仍会解析 `{{term:key}}`。
- 传入 `render` 且仅给 `term` 时，`term` 会解析进 `ctx.content`。
- `overlay` / `render` 渲染完整弹层内容，不再渲染 `title`、`items` 等结构化区块。
- `content` 为自定义组件时只替换正文区域，`title`、`items`、`note` 等结构化区块仍保留。

## 8. 兼容旧组件

`HintIcon`、`withHint`、`TermHint` 已委托给 `Tips`，旧代码可继续工作：

```tsx
<HintIcon title="自定义解释" />
<HintIcon term="lease" />
{withHint('代码仓库绑定', '仓库绑定让…')}
<TermHint label="任务租约" term="lease" />
```

新代码请直接使用 `Tips`（优先 `template` 简写）。

## 9. 稳定锚点与字段级封装

### 9.1 `data-tip` 锚点：让「字段有说明」可被自动断言

每个 `Tips` 的触发元素都会输出 `data-tip`，便于浏览器门禁与单测判定覆盖率，
不用去猜 CSS class。派生顺序：`tipId` > `term` > 字符串 `label`。

```tsx
// 推荐：显式 tipId，门禁可以按字段清单精确核对
<Tips label="优先级" tipId="task.priority" template="{{term:taskPriority}}" />

// term 作锚点（术语类字段）
<Tips term="lease" />

// 字符串 label 作锚点（自定义文案）
<Tips label="创建时间" content="任务创建时间。" />
```

- 有 `term` 时额外输出 `data-tip-term`，门禁可区分「术语表解释」与「自定义文案」。
- `children` 包裹模式下，包裹容器（`.ui-tips__trigger`）带 `data-tip` 且 `tabIndex=0`，
  键盘 Tab 到它也会触发弹层。
- 说明缺失（term 未命中、无 content）时**不会吞掉 label**：渲染为纯文本
  `.ui-tips__anchor--plain`，避免术语表漏配导致字段名凭空消失。

### 9.2 字段级封装

```tsx
import { FieldTips, ColumnTips, KeyTips } from '@/components/common'

// 表单 label / 筛选 label 旁的小号问号
<FieldTips label="优先级" tipId="task.priority" template="{{term:taskPriority}}" />

// 表格列头（直接用作 antd Table 的 title）
{ title: <ColumnTips label="Agent" term="agent" />, dataIndex: 'agent_name' }

// ID / token / key 本体：悬停或聚焦即解释
<KeyTips tipId="agent.key" content="Agent 调用凭证，只在创建时显示一次。">agk_xxx</KeyTips>
```

三者都是薄封装，锚点统一由 `Tips` 输出，门禁只需要认 `[data-tip]` 一种选择器。

## 10. 文档与代码约定

- 源码入口：`src/components/common/Tips.tsx`
- 富文本组件：`src/components/common/TipsRich.tsx`
- 模板解析实现：`src/components/common/TipsTemplate.tsx`
- 统一导出：`src/components/common/index.ts`
- 单元测试：`tests/unit/components/Tips.test.tsx`、`tests/unit/components/tipsAnchors.test.tsx`
- 样式：`src/components/common/Tips.css`

## 11. 覆盖率门禁（`npm run tips:coverage`）

前面各节讲「怎么写 Tips」，这一节讲「怎么保证该写的地方没漏」。

- 脚本：`scripts/tips-coverage.mjs`；自测：`scripts/tips-coverage.selftest.mjs`
- 命令：`npm run tips:coverage`（文本报告）、`node scripts/tips-coverage.mjs --json`（机器可读）、
  `npm run tips:coverage:selftest`（门禁自身正反两向断言）
- 退出码：`0` = 无缺口，`1` = 有缺口（可直接用作 CI 门禁）

### 11.1 扫描口径

不是全文 grep —— 只扫「读者会当成标签来读」的三类位置，避免注释和代码里的小写
标识符刷屏：

| 位置 | 形态 | 说明 |
| --- | --- | --- |
| 列头 / 卡片标题（字面量） | `title: 'Agent'`、`title="Token 预算"` | 前置 `.` 的 `document.title =` 已排除 |
| 表单标签（字面量） | `label: 'Webhook 地址'`、`label="编排"` | |
| 短文案节点 | `<Tag>MCP</Tag>`、`<th>审计</th>` | |
| 列头 / 字段（翻译表） | `title: <ColumnTips label={tp('…')} term="agent" />` 未挂时：`title: tc('key')`、`label: tp('key')`、`title={tp('key', {defaultValue})}` | 按 `src/i18n/resources/zh-CN/**/*.json` 展开 key 得到中文文案再匹配术语（见 11.3） |

**为什么加翻译表口径**：页面文案早已迁到 i18n，字面量口径清零后仍有 73 处
`title: tc(...)` / `label: tp(...)` 带着 Agent/Token/LLM 等术语却没有问号 —— 用户看到的
正是这些标签。只扫字面量等于只守住已经搬走的那一半。

术语表在脚本顶部 `TERMS` 中是**显式专有词**（Agent/MCP/Token/Webhook/租约/编排/触发/
审计……），不从 glossary 键自动拆词 —— 拆词会把 `rate`、`step`、`member` 这类泛词
当术语，实测会多出 14 处误报。

### 11.2 什么算「已覆盖」

命中位置同一行或上下 3 行内出现以下任一即视为已覆盖：

`<ColumnTips>` · `<FieldTips>` · `<KeyTips>` · `<Tips>` · `data-tip=` · `<HintIcon>` ·
`tooltip=`（antd `Form.Item` 自带的问号也算）

### 11.3 豁免与翻译表解析规则

- 行级：`// tips-coverage-ignore: <原因>`
- 文件级：`src/i18n/`（术语定义本体）、`*.test.ts(x)`（不是用户可见界面）
- 含 `${...}` 的模板拼接不当作文案判定，避免动态文案误报
- 翻译表：只用 zh-CN 中文文案判术语（en 键集合已由 glossary 一致性用例兜住）；
  同名 key 在多个命名空间重复时取首个解析结果；解析不到文案的 key 跳过（不计缺口）。
- **整句不判**：翻译出来的文案若超过 12 字或含句读（`？?。！!，,、；;：:…「」《》()（）`），
  当作句子而不是标签 —— 「确定要删除这个Token吗？」「未找到 Agent」这类提示语挂问号
  反而更吵。该过滤把首版误报从 88 处降到 73 处。

### 11.4 基线（2026-12-30 收口后）

```
扫描 410 个 tsx/jsx 文件（已排除 i18n 资源与测试），术语标签位置 186 处
  其中字面量标签 113 处、翻译表标签 73 处（按 zh-CN 文案解析）
所有术语标签位置都有 Tips 覆盖
```

历史走向：字面量口径 137 处 / 缺 121 处（T3 前基线）→ T3/T4 清零 → 加翻译表口径后
73 处翻译表标签里暴露 68 处缺口 → 本批把这 68 处 i18n 驱动的 `title/label` 包成
`<ColumnTips>`，再补 Dashboard 区块标题、API 文档页头摘要、Inbox 会话副标题 3 处
（字面量 110→113）→ **186 处 / 缺口 0**。

第二版基线（2027-01-01，句子级口径）：
- 门禁口径不变（仍只判标签位置），当前 411 文件 / **193 处（字面量 119 + 翻译表 74）** /
  缺口 0。
- 门禁**看不到句子中间**的术语，因此另加一层「行内模式」：`src/components/common/TermText.tsx`
  对整段文案里的术语逐个调用 `Tips`（锚点仍是 `data-tip`/`data-tip-term`），
  并把 `TermText` 计入 `scripts/readability-audit.mjs` 的锚点统计。
  新增台账：`docs/audits/2027-01-01-termtext-inline-tips-audit.md`。
- 行内模式的用法（强烈建议传 `only`，否则按 `DEFAULT_TERM_ALIASES` 全表匹配）：

```tsx
<PageHeader summary={<TermText text={tp('subtitle')} only={['agent', 'mcp']} />} />
<Paragraph type="secondary"><TermText text="你的 Personal Agent 持有个人人格…" /></Paragraph>
```

- 行为约定：拉丁词整词匹配、中文词子串匹配；**每段文案每个术语只标首次出现**；
  glossary 缺条时保持原文（不产生空锚点）；非字符串 children 原样返回。

### 11.5 术语表条目（glossary）与门禁术语表的对应

门禁脚本 `TERMS` 里的每个词都要能在 `src/i18n/resources/{zh-CN,en}/common.json`
的 `glossary` 里查到对应条目，否则页面挂 `<ColumnTips term="…">` 也拿不到文案，
只能降级成裸 label。2026-12-30 批次补齐了此前缺失的 15 个通用技术名词
（glossary 115 → 130 条，中英键集合一致）：

| 门禁术语 | glossary 键 | 门禁术语 | glossary 键 |
| --- | --- | --- | --- |
| LLM | `llm` | CLI | `cli` |
| API | `api` | SDK | `sdk` |
| SSE | `sse` | gRPC | `grpc` |
| Socket | `socket` | SLA | `sla` |
| Checkpoint | `checkpoint` | Embedding | `embedding` |
| Rollback | `rollback` | RAG | `rag` |
| Artifact | `artifact` | OAuth | `oauth` |
| | | JWT | `jwt` |

其余术语（Agent / MCP / Token / Worktree / Sandbox / Lease / Attempt / Autonomy / DoD /
Budget / Runner / PR / Trigger / Orchestration / Kanban / Webhook / Heartbeat /
Secret / Prompt / Context Rule / Rule Marketplace / Co-Author / Cron / Endpoint）
映射到已有键（`agent`、`mcp`、`tokenUsage`、`worktree`、`sandbox`、`lease`、…），
中文同义词同走这些键。

解析链路已由 `tests/unit/i18n/glossaryNewTerms.test.tsx` 逐条断言（term 模式与
`{{term:key}}` 模板模式都要拿到文案，含一个「不存在的键必须解析失败」的反例）。

### 11.6 页面族分组（验收口径）

全站页面按「谁在什么时候读」分成两族，T3/T4 分别清零、CI 门禁一次跑全部：

**页面族 A（Agent 与治理面）** —— 管理员/开发者配置 Agent、集成、组织策略时读到的页面：
`pages/Agents.tsx`、`pages/agents/*`、`OrganizationDetail*`、`pages/organizations/*`、
`Integrations`、`SiteFederation`、`SystemMonitor`、`RuleMarketplace`、`MCPInstallation`、
`ContextRules`/`CreateContextRule`、`CustomPrompts`、`UserManagement`、`OrganizationRoles`、
`Workflows`/`pages/workflows/*`、`Notifications`、`APIDocumentation`、`DeploymentGuide`、
`VariableDocs`、`ClientSessions`/`pages/client-sessions/*`，以及 `components/` 下被这些页面
复用的表格/卡片/弹窗（`AdminLLMConfig`、`AgentPerformanceDashboard`、`AgentTeamDetail`、
`GovernanceRuleEditor`、`Layout/TopNavigation`、`NotificationChannelManager`、
`PlatformActivityTrendSection`、`SecurityEventDetailModal`、`SecurityTrendSection`、
`TaskChatThread`、`TaskComments`、`Workflow/*`）。

**页面族 B（日常工作流）** —— 每个人每天打开的看板/任务/项目/命令中心/个人代理：
`Dashboard`/`pages/dashboard/*`、`Kanban`、`Tasks`、`TaskDetail`、`TaskLogs`、`Projects`、
`CreateProject`、`ProjectDetail`/`pages/projects/*`/`components/ProjectDetail/*`、`CreateTask`、
`pages/components/TaskDetail*`/`TaskEditor`/`TaskFormBasicInfo`、`CommandCenter`/
`pages/command-center/*`、`Inbox`/`pages/inbox/*`、`PersonalAgent`/`PersonalAgentChat`/
`pages/personal-agent/*`、`pages/console/*`，以及账号与合规页（`Login`、`Profile`、
`UserProfilePage`、`Settings`、`PrivacyPolicy`、`TermsOfService`、`CommandLineDemo`、
`TestTelegramGroup`）。

分组边界由 `tests/unit/scripts/pageFamilies.test.ts` 钉死：新增页面必须归入某一族，
否则该用例失败；文档与代码口径不会各写各的。两族清零后 `npm run tips:coverage`
输出 `所有术语标签位置都有 Tips 覆盖`、退出码 0，即两族的缺口同时为 0。
