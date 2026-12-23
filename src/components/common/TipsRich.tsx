/**
 * TipsRich —— Tips 弹层内的富文本 / 自定义布局基础组件。
 *
 * 这些组件只负责内容排版（标题、文本、列表、键值对、提示块等），
 * 可单独传给 <Tips content={...} /> / <Tips overlay={...} />，
 * 也可以组合进任意自定义 React 组件：
 *
 *   <Tips overlay={
 *     <div>
 *       <TipsTitle level={2} tone="success">团队协作说明</TipsTitle>
 *       <TipsText>按 <TipsText bold tone="info">策略</TipsText> 调度成员。</TipsText>
 *     </div>
 *   } />
 */
import type { CSSProperties, ReactNode } from 'react'

export type TipsTone = 'neutral' | 'muted' | 'info' | 'success' | 'warning' | 'danger'
export type TipsTextSize = 'xs' | 'sm' | 'md' | 'lg'
export type TipsTitleLevel = 1 | 2 | 3

export interface TipsRichItem {
  /** 要点名称（可选） */
  label?: ReactNode
  /** 要点说明 */
  desc: ReactNode
  /** 单个要点的强调色 */
  tone?: TipsTone
}

function toneClass(base: string, tone: TipsTone = 'neutral'): string {
  return `${base} ui-tips-tone--${tone}`
}

function mergeClass(...classes: Array<string | false | undefined | null>): string {
  return classes.filter(Boolean).join(' ')
}

export interface TipsTitleProps {
  children: ReactNode
  /** 标题层级：1 最大，3 最小 */
  level?: TipsTitleLevel
  /** 语义色，默认 neutral */
  tone?: TipsTone
  /** 自定义颜色（优先于 tone） */
  color?: string
  /** 标题左侧图标 */
  icon?: ReactNode
  className?: string
  style?: CSSProperties
}

/** 弹层内的标题，支持 3 个层级、语义色与自定义颜色。 */
export function TipsTitle({
  children,
  level = 1,
  tone = 'neutral',
  color,
  icon,
  className,
  style,
}: TipsTitleProps) {
  return (
    <div
      className={mergeClass(
        toneClass(`ui-tips-rich__title ui-tips-rich__title--${level}`, tone),
        className,
      )}
      style={{ color, ...style }}
    >
      {icon && <span className="ui-tips-rich__title-icon">{icon}</span>}
      <span>{children}</span>
    </div>
  )
}

export interface TipsTextProps {
  children: ReactNode
  tone?: TipsTone
  color?: string
  size?: TipsTextSize
  bold?: boolean
  italic?: boolean
  underline?: boolean
  /** 以行内代码样式展示 */
  code?: boolean
  as?: 'span' | 'div' | 'p'
  className?: string
  style?: CSSProperties
}

/** 弹层内的文本，支持颜色、字号、加粗、斜体、下划线与行内代码。 */
export function TipsText({
  children,
  tone = 'neutral',
  color,
  size = 'md',
  bold = false,
  italic = false,
  underline = false,
  code = false,
  as: Component = 'span',
  className,
  style,
}: TipsTextProps) {
  return (
    <Component
      className={mergeClass(
        toneClass('ui-tips-rich__text', tone),
        `ui-tips-rich__text--${size}`,
        bold && 'ui-tips-rich__text--bold',
        italic && 'ui-tips-rich__text--italic',
        underline && 'ui-tips-rich__text--underline',
        code && 'ui-tips-rich__text--code',
        className,
      )}
      style={{ color, ...style }}
    >
      {children}
    </Component>
  )
}

export interface TipsSectionProps {
  title?: ReactNode
  icon?: ReactNode
  tone?: TipsTone
  children: ReactNode
  className?: string
}

/** 带小标题的内容分区。 */
export function TipsSection({
  title,
  icon,
  tone = 'neutral',
  children,
  className,
}: TipsSectionProps) {
  return (
    <section className={mergeClass('ui-tips-rich__section', className)}>
      {title && (
        <TipsTitle level={3} tone={tone} icon={icon}>
          {title}
        </TipsTitle>
      )}
      <div className="ui-tips-rich__section-body">{children}</div>
    </section>
  )
}

export interface TipsListProps {
  items?: Array<TipsRichItem | ReactNode>
  children?: ReactNode
  ordered?: boolean
  compact?: boolean
  className?: string
}

function isRichItem(item: TipsRichItem | ReactNode): item is TipsRichItem {
  return Boolean(
    item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      !('$$typeof' in (item as object)) &&
      'desc' in (item as object),
  )
}

/** 要点列表，支持 `{ label, desc, tone }` 或任意 ReactNode。 */
export function TipsList({
  items,
  children,
  ordered = false,
  compact = false,
  className,
}: TipsListProps) {
  const Component = ordered ? 'ol' : 'ul'
  const source = items ?? []
  return (
    <Component
      className={mergeClass(
        'ui-tips-rich__list',
        compact && 'ui-tips-rich__list--compact',
        className,
      )}
    >
      {children}
      {source.map((item, index) => {
        if (isRichItem(item)) {
          return (
            <li key={index} className={item.tone ? `ui-tips-tone--${item.tone}` : undefined}>
              {item.label && <span className="ui-tips-rich__item-label">{item.label}</span>}
              <span className="ui-tips-rich__item-desc">{item.desc}</span>
            </li>
          )
        }
        return <li key={index}>{item as ReactNode}</li>
      })}
    </Component>
  )
}

export interface TipsKeyValueRow {
  label: ReactNode
  value: ReactNode
  tone?: TipsTone
}

export interface TipsKeyValueProps {
  rows: TipsKeyValueRow[]
  columns?: 1 | 2
  className?: string
}

/** 键值对布局，适合展示字段名与解释。 */
export function TipsKeyValue({ rows, columns = 1, className }: TipsKeyValueProps) {
  return (
    <div
      className={mergeClass('ui-tips-rich__kv', `ui-tips-rich__kv--${columns}`, className)}
    >
      {rows.map((row, index) => (
        <div key={index} className="ui-tips-rich__kv-row">
          <span
            className={toneClass(
              'ui-tips-rich__kv-label',
              row.tone ?? 'muted',
            )}
          >
            {row.label}
          </span>
          <span className="ui-tips-rich__kv-value">{row.value}</span>
        </div>
      ))}
    </div>
  )
}

export interface TipsCalloutProps {
  children: ReactNode
  tone?: TipsTone
  title?: ReactNode
  icon?: ReactNode
  className?: string
}

/** 带底色与左侧强调线的提示块，用于注意 / 成功 / 风险等场景。 */
export function TipsCallout({
  children,
  tone = 'info',
  title,
  icon,
  className,
}: TipsCalloutProps) {
  return (
    <div className={toneClass(mergeClass('ui-tips-rich__callout', className ?? ''), tone)}>
      {(title || icon) && (
        <div className="ui-tips-rich__callout-header">
          {icon && <span className="ui-tips-rich__callout-icon">{icon}</span>}
          {title && <span className="ui-tips-rich__callout-title">{title}</span>}
        </div>
      )}
      <div className="ui-tips-rich__callout-body">{children}</div>
    </div>
  )
}

export interface TipsBadgeProps {
  children: ReactNode
  tone?: TipsTone
  icon?: ReactNode
  className?: string
}

/** 小型内联标签，用于状态、风险等级等短信息。 */
export function TipsBadge({
  children,
  tone = 'info',
  icon,
  className,
}: TipsBadgeProps) {
  return (
    <span className={toneClass(mergeClass('ui-tips-rich__badge', className ?? ''), tone)}>
      {icon}
      {children}
    </span>
  )
}

export interface TipsCodeProps {
  children: ReactNode
  block?: boolean
  className?: string
}

/** 行内或块级代码。 */
export function TipsCode({ children, block = false, className }: TipsCodeProps) {
  return (
    <code
      className={mergeClass(
        block ? 'ui-tips-rich__code-block' : 'ui-tips-rich__code',
        className,
      )}
    >
      {children}
    </code>
  )
}

export interface TipsDividerProps {
  label?: ReactNode
  className?: string
}

/** 分隔线，可带一行居中说明文字。 */
export function TipsDivider({ label, className }: TipsDividerProps) {
  return (
    <div className={mergeClass('ui-tips-rich__divider', className)} role="separator">
      {label && <span className="ui-tips-rich__divider-label">{label}</span>}
    </div>
  )
}

export interface TipsColumnsProps {
  children: ReactNode
  columns?: 2 | 3
  className?: string
}

/** 多列布局容器，用于并排展示要点。 */
export function TipsColumns({ children, columns = 2, className }: TipsColumnsProps) {
  return (
    <div
      className={mergeClass(
        'ui-tips-rich__columns',
        `ui-tips-rich__columns--${columns}`,
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface TipsLinkProps {
  href: string
  children: ReactNode
  /** 是否新窗口打开，默认 true */
  external?: boolean
  tone?: TipsTone
  className?: string
}

/** 链接，默认新窗口打开并附带安全属性。 */
export function TipsLink({
  href,
  children,
  external = true,
  tone = 'info',
  className,
}: TipsLinkProps) {
  return (
    <a
      href={href}
      className={toneClass(mergeClass('ui-tips-rich__link', className ?? ''), tone)}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      {children}
    </a>
  )
}
