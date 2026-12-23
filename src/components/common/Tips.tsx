/**
 * Tips —— 全站统一的「问号提示」组件。
 *
 * 统一替代零散的 antd Tooltip + QuestionCircleOutlined，支持结构化内容：
 * 标题、正文、要点列表、示例、使用提示、注意事项、文档链接与快捷键。
 *
 * 用法：
 *   <Tips term="agent" />                             按 common.json glossary 解释术语
 *   <Tips title="工作区" content="..." />             直接给结构化说明
 *   <Tips label="在线状态" term="agentStatus" />      文本 + 问号
 *   <Tips content="...">{children}</Tips>             包裹任意触发元素（不渲染问号）
 */
import type { ReactNode } from 'react'
import { Tooltip } from 'antd'
import type { TooltipProps } from 'antd'
import { QuestionCircleOutlined } from '@ant-design/icons'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import './Tips.css'

export type TipsPlacement = NonNullable<TooltipProps['placement']>

export interface TipsItem {
  /** 要点名称（可选） */
  label?: ReactNode
  /** 要点说明 */
  desc: ReactNode
}

export interface TipsProps {
  /** 全站术语表键名（common.json → glossary.<term>） */
  term?: string
  /** 提示标题 */
  title?: ReactNode
  /** 正文说明；若同时提供 term，则优先使用 content */
  content?: ReactNode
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

  let resolvedContent = content
  if (resolvedContent === undefined && term) {
    const key = `glossary.${term}`
    const lookup = tc(key)
    resolvedContent = lookup === key ? undefined : lookup
  }

  const hasBody =
    resolvedContent !== undefined && resolvedContent !== null && resolvedContent !== ''
  const hasStructured = Boolean(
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

  const contentNode = (
    <div className={className ? `ui-tips__content ${className}` : 'ui-tips__content'}>
      {(title || shortcut) && (
        <div className="ui-tips__header">
          {title && <span className="ui-tips__title">{title}</span>}
          {shortcut && <kbd className="ui-tips__shortcut">{shortcut}</kbd>}
        </div>
      )}
      {hasBody && <div className="ui-tips__desc">{resolvedContent}</div>}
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
      classNames={{ root: 'ui-tips-overlay' }}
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
