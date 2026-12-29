/**
 * HintIcon —— 兼容旧用法的问号提示包装，底层统一走自定义 Tips 组件。
 *
 * 两种用法：
 *   <HintIcon title="自定义解释" />           直接给解释文本
 *   <HintIcon term="lease" />                 按全站术语表解释（common.json 的 glossary 段，
 *                                             同一术语在任何页面解释保持一致）
 *
 * 文案要求：解释"这是什么、对你意味着什么"，而不是重复标签本身。
 */
import type { ReactNode } from 'react'
import { Tips } from './Tips'

interface HintIconProps {
  /** 直接指定解释内容（优先于 term） */
  title?: ReactNode
  /** 全站术语表键名（common.json → glossary.<term>） */
  term?: string
  /** 稳定锚点 id（浏览器覆盖率门禁据此统计 [data-tip]），缺省时退化为 term. 前缀 */
  tipId?: string
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'
}

export function HintIcon({ title, term, tipId, placement = 'top' }: HintIconProps) {
  const anchor = tipId || (term ? `hint.${term}` : undefined)
  return <Tips content={title} term={term} tipId={anchor} placement={placement} size="small" />
}

/**
 * 在卡片标题等行内元素后附加 HintIcon 的便捷写法：
 *   title={withHint('代码仓库绑定', '仓库绑定让…')}
 */
export function withHint(label: ReactNode, hint: ReactNode, tipId?: string): ReactNode {
  return (
    <span>
      {label}
      <HintIcon title={hint} tipId={tipId} />
    </span>
  )
}

/**
 * 术语提示：渲染术语标签本体 + 问号，用于行内正文中的名词。
 *   <TermHint label="任务租约" term="lease" />
 */
export function TermHint({ label, term }: { label: ReactNode; term: string }) {
  return (
    <span>
      {label}
      <HintIcon term={term} />
    </span>
  )
}
