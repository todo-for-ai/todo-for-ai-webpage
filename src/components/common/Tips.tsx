/**
 * Tips —— 全站统一的「问号提示」组件。
 *
 * 统一替代零散的 antd Tooltip + QuestionCircleOutlined，支持以下能力：
 *   1. 术语表提示（term / {{term:key}}）
 *   2. 结构化提示（title / content / items / example / action / note / link / shortcut）
 *   3. 富文本与任意 ReactNode 内容
 *   4. 轻量模板简写（template + vars，推荐默认使用）
 *   5. 调用方自定义组件 / 渲染函数（render / overlay / content，带上下文与 data）
 *   6. 包裹任意触发元素、尺寸 / 色调 / 位置 / 触发方式 / 禁用等外观行为控制
 *
 * ── 1. 基础用法 ────────────────────────────────────────────────────────────
 *   // 术语表提示：按 common.json → glossary.<term> 获取解释
 *   <Tips term="agent" />
 *   <Tips label="在线状态" term="agentStatus" />         // 文本标签 + 问号
 *   <Tips label="总事件" template="{{term:eventLevel}}" />
 *
 *   // 直接文本说明
 *   <Tips content="当前工作区的 Agent 总数。" />
 *   <Tips label="Total" content="当前工作区的 Agent 总数。" />
 *
 *   // 包裹任意触发元素：不渲染问号图标，仅提供提示
 *   <Tips content="点击创建新的 Agent。">
 *     <Button>创建</Button>
 *   </Tips>
 *
 *   // 便捷别名：等价于 <Tips label={label} ... />
 *   <TipsLabel label="在线状态" term="agentStatus" size="small" />
 *
 * ── 2. 结构化提示 ──────────────────────────────────────────────────────────
 * 适用需要分块说明、包含示例 / 注意事项 / 文档链接的场景：
 *
 *   <Tips
 *     label="工作区"
 *     title="工作区是什么？"
 *     content="工作区用于隔离不同项目下的 Agent、任务与审批数据。"
 *     items={[
 *       { label: '默认工作区', desc: '新安装自动创建' },
 *       { label: '多工作区', desc: '按团队或项目拆分' },
 *     ]}
 *     example="切换到「支付系统」工作区后，只看到该项目的 Agent。"
 *     action="在右上角下拉框中选择或新建工作区。"
 *     note="切换工作区会刷新当前页面的列表数据。"
 *     link={{ label: '查看工作区文档', href: '/docs/workspaces' }}
 *     shortcut="⌘ + K"
 *     tone="info"
 *   />
 *
 * 结构化字段说明：
 *   title       标题（可与 shortcut 同行显示）
 *   content     正文（任意 ReactNode；同时提供 term 时 content 优先）
 *   items       要点列表，元素可为 { label?, desc } 或任意 ReactNode
 *   example     示例区块（固定标签「示例」）
 *   action      使用方式区块（固定标签「怎么用」）
 *   note        注意事项区块（固定标签「注意」）
 *   link        文档链接 { label?, href }（默认文案「查看文档」，新窗口打开）
 *   shortcut    快捷键展示（渲染为 <kbd>）
 *   tone        弹层色调：neutral | muted | info | success | warning | danger
 *
 * ── 3. 富文本 / 任意 ReactNode ─────────────────────────────────────────────
 * content 与 overlay 均可传入任意 JSX，适合行内加粗、斜体、着色等简单排版：
 *
 *   <Tips
 *     label="说明"
 *     content={<span><strong>加粗</strong> <em>斜体</em> <span style={{ color: '#1677ff' }}>蓝色</span></span>}
 *   />
 *
 *   // overlay 传入完整 JSX，优先级高于 content 与结构化字段
 *   <Tips label="自定义" tone="info" overlay={<MyTipContent />} />
 *
 * Tips 同时导出一组富文本基础组件，可自由组合进 overlay / content / 自定义组件：
 *   TipsTitle     标题（level 1-3、tone、color、icon）
 *   TipsText      文本（tone、color、size、bold、italic、underline、code、as）
 *   TipsSection   带小标题的分区
 *   TipsList      列表（有序/无序、{ label, desc, tone } 或 ReactNode）
 *   TipsKeyValue  键值对（多列）
 *   TipsCallout   提示块（info/success/warning/danger，可带 title/icon）
 *   TipsBadge     行内小标签
 *   TipsCode      行内 / 块级代码
 *   TipsDivider   分隔线（可带 label）
 *   TipsColumns   多列布局（2/3 列）
 *   TipsLink      安全外链（默认新窗口 + noopener noreferrer）
 *
 * ── 4. 模板简写（最常用，推荐默认使用）────────────────────────────────────
 * 一行字符串即可完成常见提示，不必手写 JSX 或引入富文本组件：
 *
 *   // 4.1 行内短提示
 *   <Tips label="状态" template="**在线状态**：表示 Agent 是否在线。" />
 *
 *   // 4.2 多行模板（标题 / 列表 / 提示块自动排版）
 *   <Tips
 *     label="协作中心"
 *     tone="info"
 *     template={[
 *       '## 协作中心看什么？',
 *       '把多个 Agent 的**运行状态**、**任务进度**与**人工审批**集中在一页。',
 *       '- **Agent 状态**：查看在线、忙碌或异常',
 *       '- **任务监控**：追踪执行进度与耗时',
 *       '> [warning] **不会自动放行**：*高风险操作会等待人工决定。*',
 *     ].join('\n')}
 *   />
 *
 *   // 4.3 变量插值（vars 支持字符串、数字、布尔或 ReactNode）
 *   <Tips label="预算" template="当前已用 **{{used}}** / {{total}}" vars={{ used: 3, total: 10 }} />
 *
 *   // 4.4 i18n 术语（自动从 common.json → glossary.<key> 解析，可与模板内容混排）
 *   <Tips template="{{term:agent}}" />
 *   <Tips label="状态" template="**状态说明**：{{term:agentStatus}}" />
 *
 * 模板语法：
 *   # / ## / ### 标题        → TipsTitle（1/2/3 级）
 *   - 项 / * 项              → 无序列表（TipsList）
 *   1. 项                    → 有序列表
 *   > 内容                   → info 提示块；> [success|warning|danger] 可指定色调
 *   ! 内容                   → warning 提示块
 *   !! 内容                  → danger 提示块
 *   ---                      → 分隔线
 *   ``` 多行代码 ```          → 块级代码
 *   **加粗** *斜体* `行内代码` [文本](链接)
 *   {{变量名}}               → 从 vars 插值
 *   {{term:术语键名}}        → 从术语表解析
 * 模板说明：
 *   - 链接仅允许 http(s)://、mailto:、站内路径（/ 或 # 开头），其余协议降级为纯文本。
 *   - 按行解析：连续普通文本行合并为一段（保留换行），空行分隔段落。
 *   - 未知变量保留原始占位符 {{name}}，未知术语保留原始占位符 {{term:key}}。
 *   - vars 可传入 'term:xxx' 键覆盖内置术语解析结果。
 *   - 需要交互控件、复杂布局或复用组件时，再改用 content / overlay / render。
 *
 * 也可在自定义组件中嵌入模板片段：
 *   import { TipsTemplate, renderTipsTemplate } from '@/components/common'
 *   <TipsTemplate template="**提示**：{{msg}}" vars={{ msg: '内容' }} />
 *   const node = renderTipsTemplate('## 小标题\n正文')
 *
 * ── 5. 调用方自定义组件 / 渲染函数 ─────────────────────────────────────────
 * 适合需要复用、读取业务数据或使用 hooks 的提示内容：
 *
 *   function BudgetTip({ title, data }: TipsRenderContext) {
 *     return (
 *       <div>
 *         <TipsTitle level={2}>{title}</TipsTitle>
 *         <TipsText>已使用 {String((data as { used?: number })?.used ?? 0)} 次</TipsText>
 *       </div>
 *     )
 *   }
 *
 *   <Tips label="预算" title="本月预算" render={BudgetTip} data={{ used: 3 }} />
 *   <Tips label="说明" overlay={BudgetTip} data={{ used: 3 }} />       // 完整弹层
 *   <Tips label="说明" content={BudgetTip} />                         // 仅替换正文区域
 *   <Tips label="说明" render={(ctx) => <span>当前色调：{ctx.tone}</span>} />
 *
 * 支持直接传入：
 *   - 函数组件 / 类组件
 *   - 渲染函数 (ctx: TipsRenderContext) => ReactNode
 *   - React.memo / React.forwardRef / React.lazy 包装后的组件对象
 *   - 普通 JSX 元素（按 ReactNode 渲染）
 *
 * TipsRenderContext（自定义组件接收的 props）：
 *   label        触发区文本标签
 *   title        结构化标题
 *   content      正文（按 term 解析后的结果或原始 content；content 本身为组件时为 undefined）
 *   term         原始术语键名
 *   tone         最终生效的色调
 *   items        结构化要点列表
 *   example      示例
 *   action       使用方式
 *   note         注意事项
 *   link         链接
 *   shortcut     快捷键
 *   data         调用方通过 data 透传的任意业务数据
 *
 * 优先级（高 → 低）：render > overlay > template > content / 结构化 props。
 * 传入 template 时仍会解析 {{term:key}}；传入 render 且仅给 term 时，term 会解析进 ctx.content。
 *
 * ── 6. 触发行为与通用 props ────────────────────────────────────────────────
 *   children         自定义触发元素；提供后不渲染问号图标
 *   label            显示在问号前的文本标签
 *   size             'default' | 'small'，控制问号尺寸
 *   tone             弹层色调，默认 'neutral'
 *   placement        弹层位置，默认 'top'（antd Tooltip placement）
 *   trigger          触发方式，默认 ['hover', 'focus']
 *   disabled         为 true 时只渲染触发元素，不包装 Tooltip
 *   maxWidth         弹层最大宽度，默认 380
 *   className        附加到弹层内容容器的 className
 *   contentClassName 附加到弹层内容容器的自定义 className
 *   ariaLabel        问号按钮的无障碍名称；未传时依次回退到 title / label / '查看说明'
 *
 * 行为说明：
 *   - 所有内容字段都为空时不渲染 Tooltip，直接返回 children（或空）。
 *   - 弹层支持 hover 与 focus 触发，键盘可聚焦问号图标。
 *   - 弹层圆角 ≤ 8px、无紫色主强调色，遵循全站 UI 约束。
 *   - 旧组件 HintIcon / withHint / TermHint 已委托给 Tips，新代码请直接使用 Tips。
 */
import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { Tooltip } from 'antd'
import type { TooltipProps } from 'antd'
import { QuestionCircleOutlined } from '@ant-design/icons'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import type { TipsTone } from './TipsRich'
import { TipsTemplate } from './TipsTemplate'
import type { TipsTemplateVars } from './TipsTemplate'
import './Tips.css'

export {
  TipsTitle,
  TipsText,
  TipsSection,
  TipsList,
  TipsKeyValue,
  TipsCallout,
  TipsBadge,
  TipsCode,
  TipsDivider,
  TipsColumns,
  TipsLink,
} from './TipsRich'
export { TipsTemplate, renderTipsTemplate } from './TipsTemplate'
export type { TipsTemplateProps, TipsTemplateVars } from './TipsTemplate'
export type {
  TipsTone,
  TipsTextSize,
  TipsTitleLevel,
  TipsRichItem,
  TipsTitleProps,
  TipsTextProps,
  TipsSectionProps,
  TipsListProps,
  TipsKeyValueRow,
  TipsKeyValueProps,
  TipsCalloutProps,
  TipsBadgeProps,
  TipsCodeProps,
  TipsDividerProps,
  TipsColumnsProps,
  TipsLinkProps,
} from './TipsRich'

export type TipsPlacement = NonNullable<TooltipProps['placement']>

export interface TipsItem {
  /** 要点名称（可选） */
  label?: ReactNode
  /** 要点说明 */
  desc: ReactNode
}

/** Tips 传给自定义组件 / 渲染函数的上下文 */
export interface TipsRenderContext {
  /** 触发区文本标签 */
  label?: ReactNode
  /** 结构化的标题 */
  title?: ReactNode
  /** 正文说明（按 term 解析后的结果或原始 content；content 本身为组件时为 undefined） */
  content?: ReactNode
  /** 原始术语键名 */
  term?: string
  /** 最终生效的色调 */
  tone: TipsTone
  /** 结构化要点列表 */
  items?: Array<TipsItem | ReactNode>
  /** 示例 */
  example?: ReactNode
  /** 使用方式 */
  action?: ReactNode
  /** 注意事项 */
  note?: ReactNode
  /** 链接 */
  link?: { label?: ReactNode; href: string }
  /** 快捷键 */
  shortcut?: ReactNode
  /** 调用方通过 data 透传的任意业务数据 */
  data?: unknown
}

/** 渲染函数：直接返回 ReactNode */
export type TipsRenderFunction = (context: TipsRenderContext) => ReactNode

/** 可作为 Tips 内容的自定义渲染器：函数组件 / 渲染函数 / memo / forwardRef / lazy 组件 */
export type TipsRenderer =
  | ComponentType<TipsRenderContext>
  | TipsRenderFunction

/** 自定义渲染器或普通 ReactNode；支持函数/组件对象直接传入 */
export type TipsContent = ReactNode | TipsRenderer

export interface TipsProps {
  /** 全站术语表键名（common.json → glossary.<term>） */
  term?: string
  /** 提示标题 */
  title?: ReactNode
  /** 正文说明，支持任意 ReactNode（加粗、斜体、着色文本、JSX 等），也可直接传自定义组件 / 渲染函数；若同时提供 term，则优先使用 content */
  content?: TipsContent
  /** 完整自定义弹层内容：任意 ReactNode，或直接传自定义组件 / 渲染函数（如 overlay={MyTip}） */
  overlay?: TipsContent
  /** 自定义内容渲染器：直接传组件或渲染函数，渲染完整弹层内容；优先级最高 高于 overlay / content / 结构化字段 */
  render?: TipsRenderer
  /** 透传给自定义组件 / 渲染函数的任意业务数据（ctx.data） */
  data?: unknown
  /** 模板字符串简写：一行/多行轻量 Markdown 模板，支持标题、列表、提示块、加粗、斜体、代码、链接与 {{变量}} 插值 */
  template?: string
  /** template 中 {{变量名}} 的插值表 */
  vars?: TipsTemplateVars
  /** 弹层色调，影响强调边框与标题强调色 */
  tone?: TipsTone
  /** 自定义内容区域附加 className */
  contentClassName?: string
  /** 要点列表 */
  items?: Array<TipsItem | ReactNode>
  /** 示例 / 场景 */
  example?: ReactNode
  /** 使用方式说明 */
  action?: ReactNode
  /** 注意事项 / 风险提示 */
  note?: ReactNode
  /** 文档或详情链接 */
  link?: { label?: ReactNode; href: string }
  /** 快捷键展示 */
  shortcut?: ReactNode
  /** 自定义触发元素；提供后不渲染问号图标 */
  children?: ReactNode
  /** 显示在问号前的文本标签 */
  label?: ReactNode
  placement?: TipsPlacement
  trigger?: TooltipProps['trigger']
  /** 问号尺寸 */
  size?: 'small' | 'default'
  className?: string
  ariaLabel?: string
  disabled?: boolean
  maxWidth?: number
}

const COMPONENT_TYPE_SYMBOLS = new Set<symbol>([
  Symbol.for('react.memo'),
  Symbol.for('react.forward_ref'),
  Symbol.for('react.lazy'),
  Symbol.for('react.provider'),
  Symbol.for('react.context'),
])

function isComponentObject(value: unknown): value is ComponentType<TipsRenderContext> {
  if (typeof value !== 'object' || value === null) return false
  const sym = (value as { $$typeof?: unknown }).$$typeof
  return typeof sym === 'symbol' && COMPONENT_TYPE_SYMBOLS.has(sym)
}

/** 判断传入值是否为可渲染的自定义组件 / 渲染函数 */
export function isTipsRenderer(value: unknown): value is TipsRenderer {
  return typeof value === 'function' || isComponentObject(value)
}

function isTipItem(item: TipsItem | ReactNode): item is TipsItem {
  return Boolean(
    item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      !('$$typeof' in (item as object)) &&
      'desc' in (item as object),
  )
}

export function Tips({
  term,
  title,
  content,
  overlay,
  render,
  data,
  template,
  vars,
  tone = 'neutral',
  contentClassName,
  items,
  example,
  action,
  note,
  link,
  shortcut,
  children,
  label,
  placement = 'top',
  trigger,
  size = 'default',
  className,
  ariaLabel,
  disabled = false,
  maxWidth = 380,
}: TipsProps) {
  const { tc } = usePageTranslation('common')

  const hasRender = isTipsRenderer(render)
  const hasOverlay = !hasRender && overlay !== undefined && overlay !== null && overlay !== false
  const hasTemplate = !hasRender && !hasOverlay && typeof template === 'string' && template.trim().length > 0
  const isTemplateMode = hasTemplate
  const contentIsRenderer = !isTemplateMode && isTipsRenderer(content)
  let resolvedContent: ReactNode = contentIsRenderer ? undefined : (content as ReactNode)
  if (!hasTemplate && !hasOverlay && resolvedContent === undefined && term) {
    const key = `glossary.${term}`
    const lookup = tc(key)
    resolvedContent = lookup === key ? undefined : lookup
  }

  const hasBody = contentIsRenderer || (
    resolvedContent !== undefined && resolvedContent !== null && resolvedContent !== ''
  )
  const hasStructured = hasTemplate || hasRender || hasOverlay || Boolean(
    title || hasBody || items?.length || example || action || note || link || shortcut,
  )

  if (!hasStructured) {
    return <>{children}</>
  }

  const defaultAriaLabel =
    ariaLabel ||
    (typeof title === 'string' && title) ||
    (typeof label === 'string' && label) ||
    '查看说明'

  const templateVars: TipsTemplateVars = { ...vars }
  if (hasTemplate) {
    const termPattern = /\{\{\s*term:([\w.-]+)\s*\}\}/g
    let match: RegExpExecArray | null
    while ((match = termPattern.exec(template as string)) !== null) {
      const key = match[1]
      const varName = `term:${key}`
      if (varName in templateVars) continue
      const glossaryKey = `glossary.${key}`
      const lookup = tc(glossaryKey)
      if (lookup !== glossaryKey) {
        templateVars[varName] = lookup
      }
    }
  }

  const renderContext: TipsRenderContext = {
    label,
    title,
    content: resolvedContent,
    term,
    tone,
    items,
    example,
    action,
    note,
    link,
    shortcut,
    data,
  }

  const renderCustom = (value: TipsContent): ReactNode =>
    isTipsRenderer(value)
      ? createElement(value as ComponentType<TipsRenderContext>, renderContext)
      : (value as ReactNode)

  const contentNode = (
    <div
      className={[
        'ui-tips__content',
        (hasOverlay || hasRender || hasTemplate) && 'ui-tips__content--custom',
        contentClassName,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {hasTemplate ? (
        <TipsTemplate template={template as string} vars={templateVars} />
      ) : hasRender ? (
        renderCustom(render)
      ) : hasOverlay ? (
        renderCustom(overlay)
      ) : (
        <>
          {(title || shortcut) && (
            <div className="ui-tips__header">
              {title && <span className="ui-tips__title">{title}</span>}
              {shortcut && <kbd className="ui-tips__shortcut">{shortcut}</kbd>}
            </div>
          )}
          {hasBody && (
            <div className="ui-tips__desc">
              {contentIsRenderer ? renderCustom(content) : resolvedContent}
            </div>
          )}
          {items && items.length > 0 && (
            <ul className="ui-tips__list">
              {items.map((item, index) => {
                if (isTipItem(item)) {
                  return (
                    <li key={index}>
                      {item.label && (
                        <span className="ui-tips__item-label">{item.label}</span>
                      )}
                      <span>{item.desc}</span>
                    </li>
                  )
                }
                return <li key={index}>{item as ReactNode}</li>
              })}
            </ul>
          )}
          {example && (
            <div className="ui-tips__block ui-tips__example">
              <span className="ui-tips__block-label">示例</span>
              <div>{example}</div>
            </div>
          )}
          {action && (
            <div className="ui-tips__block ui-tips__action">
              <span className="ui-tips__block-label">怎么用</span>
              <div>{action}</div>
            </div>
          )}
          {note && (
            <div className="ui-tips__block ui-tips__note">
              <span className="ui-tips__block-label">注意</span>
              <div>{note}</div>
            </div>
          )}
          {link && (
            <a
              className="ui-tips__link"
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.label || '查看文档'}
            </a>
          )}
        </>
      )}
    </div>
  )

  const triggerNode = children ? (
    children
  ) : (
    <span
      className={`ui-tips__anchor${size === 'small' ? ' ui-tips__anchor--small' : ''}`}
    >
      {label && <span className="ui-tips__label">{label}</span>}
      <span
        className="ui-tips__icon"
        role="img"
        aria-label={defaultAriaLabel}
        tabIndex={0}
      >
        <QuestionCircleOutlined />
      </span>
    </span>
  )

  if (disabled) {
    return <>{triggerNode}</>
  }

  return (
    <Tooltip
      title={contentNode}
      placement={placement}
      trigger={trigger ?? ['hover', 'focus']}
      classNames={{ root: `ui-tips-overlay ui-tips-overlay--${tone}` }}
      styles={{ root: { maxWidth } }}
      arrow
    >
      {triggerNode}
    </Tooltip>
  )
}

/** 文本 + 问号 的便捷别名，语义与 <Tips label=... /> 一致 */
export function TipsLabel({ label, ...rest }: TipsProps) {
  return <Tips label={label} {...rest} />
}

export default Tips
