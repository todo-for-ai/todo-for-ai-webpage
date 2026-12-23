/**
 * TipsTemplate —— Tips 的轻量模板调用方式。
 *
 * 大多数提示只需要一行模板字符串，不必手写 JSX：
 *
 *   <Tips label="状态" template="**在线状态**：表示 Agent 是否在线。\n- 心跳：定期上报存活\n> 注意：离线超过 5 分钟会标红" />
 *
 * 支持的语法（类似精简 Markdown）：
 *   # / ## / ### 标题        → TipsTitle（对应 1/2/3 级）
 *   - 列表项 / * 列表项      → TipsList
 *   1. 有序列表项             → 有序 TipsList
 *   > 内容                   → info 提示块；> [success] / [warning] / [danger] 可指定色调
 *   ! 内容                   → warning 提示块
 *   !! 内容                  → danger 提示块
 *   ---                      → 分隔线
 *   ``` 多行代码 ```          → 块级代码
 *   **加粗** *斜体* `行内代码` [文本](链接)
 *   {{变量名}}               → 从 vars 中插值（支持字符串、数字或 ReactNode）
 *   {{term:术语键名}}        → 从 common.json 的 glossary 解析术语（由 <Tips> 自动注入）
 *
 * 模板内容由 TipsTemplate 渲染，外层仍由 <Tips> 提供问号、label、tone、placement 等能力。
 */
import { Fragment } from 'react'
import type { ReactNode } from 'react'
import {
  TipsCallout,
  TipsCode,
  TipsDivider,
  TipsList,
  TipsText,
  TipsTitle,
} from './TipsRich'
import type { TipsTone } from './TipsRich'

export type TipsTemplateVars = Record<string, ReactNode | string | number | boolean | null | undefined>

export interface TipsTemplateProps {
  /** 模板字符串 */
  template: string
  /** {{变量名}} 插值表 */
  vars?: TipsTemplateVars
  className?: string
}

const INLINE_PATTERN =
  /(\{\{\s*[\w.:-]+\s*\}\}|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

const SAFE_HREF = /^(https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i

function parseInline(
  text: string,
  vars: TipsTemplateVars | undefined,
  keyPrefix: string,
  depth = 0,
): ReactNode[] {
  const nodes: ReactNode[] = []
  const parts = text.split(INLINE_PATTERN)
  parts.forEach((part, index) => {
    if (!part) return
    const key = `${keyPrefix}-${index}`
    if (part.startsWith('{{') && part.endsWith('}}')) {
      const name = part.slice(2, -2).trim()
      const value = vars?.[name]
      if (value === undefined) {
        nodes.push(<Fragment key={key}>{part}</Fragment>)
        return
      }
      if (depth < 2 && (typeof value === 'string' || typeof value === 'number')) {
        nodes.push(
          <Fragment key={key}>
            {parseInline(String(value), vars, key, depth + 1)}
          </Fragment>,
        )
      } else if (typeof value === 'boolean' || value === null) {
        nodes.push(<Fragment key={key}>{String(value ?? '')}</Fragment>)
      } else {
        nodes.push(<Fragment key={key}>{value}</Fragment>)
      }
      return
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      nodes.push(
        <strong key={key} className="ui-tips-tpl__bold">
          {parseInline(part.slice(2, -2), vars, key, depth)}
        </strong>,
      )
      return
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      nodes.push(
        <em key={key} className="ui-tips-tpl__italic">
          {parseInline(part.slice(1, -1), vars, key, depth)}
        </em>,
      )
      return
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      nodes.push(<TipsCode key={key}>{part.slice(1, -1)}</TipsCode>)
      return
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (linkMatch) {
      const [, label, href] = linkMatch
      if (SAFE_HREF.test(href)) {
        nodes.push(
          <a
            key={key}
            className="ui-tips-rich__link ui-tips-tone--info"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {parseInline(label, vars, key, depth)}
          </a>,
        )
      } else {
        nodes.push(<Fragment key={key}>{parseInline(label, vars, key, depth)}</Fragment>)
      }
      return
    }
    nodes.push(<Fragment key={key}>{part}</Fragment>)
  })
  return nodes
}

type TemplateBlock =
  | { type: 'title'; level: 1 | 2 | 3; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'callout'; tone: TipsTone; text: string }
  | { type: 'paragraph'; lines: string[] }
  | { type: 'code'; code: string }
  | { type: 'divider' }

function parseBlocks(template: string): TemplateBlock[] {
  const lines = template.replace(/\r\n?/g, '\n').split('\n')
  const blocks: TemplateBlock[] = []
  let index = 0

  const pushParagraphLine = (line: string) => {
    const last = blocks[blocks.length - 1]
    if (last && last.type === 'paragraph') {
      last.lines.push(line)
      return
    }
    blocks.push({ type: 'paragraph', lines: [line] })
  }

  while (index < lines.length) {
    const raw = lines[index]
    const line = raw.trim()

    if (!line) {
      index += 1
      continue
    }

    if (line.startsWith('```')) {
      const codeLines: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index])
        index += 1
      }
      index += 1
      blocks.push({ type: 'code', code: codeLines.join('\n') })
      continue
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line)
    if (headingMatch) {
      blocks.push({
        type: 'title',
        level: headingMatch[1].length as 1 | 2 | 3,
        text: headingMatch[2],
      })
      index += 1
      continue
    }

    if (/^-{3,}$/.test(line)) {
      blocks.push({ type: 'divider' })
      index += 1
      continue
    }

    const listMatch = /^[-*]\s+(.+)$/.exec(line)
    if (listMatch) {
      const items: string[] = []
      while (index < lines.length) {
        const current = lines[index].trim()
        const match = /^[-*]\s+(.+)$/.exec(current)
        if (!match) break
        items.push(match[1])
        index += 1
      }
      blocks.push({ type: 'list', items })
      continue
    }

    const orderedMatch = /^\d+\.\s+(.+)$/.exec(line)
    if (orderedMatch) {
      const items: string[] = []
      while (index < lines.length) {
        const match = /^\d+\.\s+(.+)$/.exec(lines[index].trim())
        if (!match) break
        items.push(match[1])
        index += 1
      }
      blocks.push({ type: 'list', items, ordered: true })
      continue
    }

    const dangerMatch = /^!!\s+(.+)$/.exec(line)
    if (dangerMatch) {
      blocks.push({ type: 'callout', tone: 'danger', text: dangerMatch[1] })
      index += 1
      continue
    }

    const warningMatch = /^!\s+(.+)$/.exec(line)
    if (warningMatch) {
      blocks.push({ type: 'callout', tone: 'warning', text: warningMatch[1] })
      index += 1
      continue
    }

    const calloutMatch = /^>\s*(?:\[(info|success|warning|danger)\]\s*)?(.*)$/.exec(line)
    if (calloutMatch) {
      const tone = (calloutMatch[1] as TipsTone | undefined) ?? 'info'
      const text = calloutMatch[2]
      if (text) {
        blocks.push({ type: 'callout', tone, text })
      }
      index += 1
      continue
    }

    pushParagraphLine(line)
    index += 1
  }

  return blocks
}

/** 把模板字符串解析为 ReactNode，可用于自定义布局中嵌入模板片段。 */
export function renderTipsTemplate(
  template: string,
  vars?: TipsTemplateVars,
): ReactNode {
  const blocks = parseBlocks(template)
  return blocks.map((block, blockIndex) => {
    const key = `tpl-${blockIndex}`
    switch (block.type) {
      case 'title':
        return (
          <TipsTitle key={key} level={block.level}>
            {parseInline(block.text, vars, key)}
          </TipsTitle>
        )
      case 'list':
        return (
          <TipsList
            key={key}
            ordered={block.ordered}
            items={block.items.map((item, itemIndex) => (
              <Fragment key={`${key}-${itemIndex}`}>
                {parseInline(item, vars, `${key}-${itemIndex}`)}
              </Fragment>
            ))}
          />
        )
      case 'callout':
        return (
          <TipsCallout key={key} tone={block.tone}>
            {parseInline(block.text, vars, key)}
          </TipsCallout>
        )
      case 'code':
        return (
          <TipsCode key={key} block>
            {block.code}
          </TipsCode>
        )
      case 'divider':
        return <TipsDivider key={key} />
      case 'paragraph':
      default:
        return (
          <TipsText key={key} as="div">
            {block.lines.map((line, lineIndex) => (
              <Fragment key={`${key}-${lineIndex}`}>
                {lineIndex > 0 && <br />}
                {parseInline(line, vars, `${key}-${lineIndex}`)}
              </Fragment>
            ))}
          </TipsText>
        )
    }
  })
}

/** 将模板字符串渲染为 Tips 弹层内容。 */
export function TipsTemplate({ template, vars, className }: TipsTemplateProps) {
  return (
    <div
      className={['ui-tips-tpl', className].filter(Boolean).join(' ')}
      data-tips-template=""
    >
      {renderTipsTemplate(template, vars)}
    </div>
  )
}

export default TipsTemplate
