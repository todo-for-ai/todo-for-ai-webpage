/**
 * Tips —— 全站统一的「问号提示」组件。
 *
 * 统一替代零散的 antd Tooltip + QuestionCircleOutlined，支持：
 *   - 术语表提示（term / 模板 {{term:key}}）
 *   - 结构化提示（title / content / items / example / action / note / link / shortcut）
 *   - 富文本与任意 ReactNode（content / overlay / TipsTitle 等基础组件）
 *   - 轻量模板简写（template + vars，推荐默认使用）
 *   - 调用方自定义组件 / 渲染函数（render / overlay / content，带 TipsRenderContext 与 data）
 *   - 包裹触发元素、色调 / 尺寸 / 位置 / 触发方式 / 禁用等外观行为控制
 *
 * 快速示例：
 *   <Tips label="在线状态" term="agentStatus" />
 *   <Tips label="说明" template="**在线状态**：表示 Agent 是否在线。\n- 心跳：定期上报" />
 *   <Tips label="状态" template="**状态说明**：{{term:agentStatus}}" />
 *   <Tips label="预算" render={BudgetTip} data={{ used: 3 }} />
 *   <Tips content="按钮说明"><Button>创建</Button></Tips>
 *
 * 渲染优先级（高 → 低）：render > overlay > template > content / 结构化 props。
 * 完整用法、模板语法、自定义组件上下文与通用 Props 见 docs/TIPS.md。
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
