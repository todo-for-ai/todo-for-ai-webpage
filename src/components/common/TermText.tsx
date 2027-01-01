/**
 * TermText —— 把一段文案里的技术名词自动挂上行内问号提示。
 *
 * 背景（可读性迭代 2 · T1）：`tips-coverage` 门禁只认得「标签位置」的术语
 * （列头、表单 label、`title:` 字面量），页面里真正劝退新人的往往是句子中间的
 * 名词 —— 页头说明「MCP 是 AI 助手与平台通信的标准协议，按你使用的助手复制配置」
 * 里的 MCP、Skill、Agent 全是裸词，一个问号都没有。
 *
 * 本组件补这一层：传入最终文案（通常是 `tp('subtitle')` 的字符串），按术语字典
 * 匹配，**每个术语只标注首次出现**，用项目自有 `Tips` 的问号渲染（不新造组件）。
 * 术语在 zh-CN glossary 里没有条目时保持原文，不会静默吞字。
 *
 * 用法：
 *   <TermText text={tp('subtitle')} />
 *   <TermText text={description} terms={['个人代理:personaPreset']} />
 *   <TermText text={summary} only={['agent', 'mcp']} />   // 只标注白名单术语
 */
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { Tips } from './Tips'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'

/** 文案里常见写法 → glossary 键。只收「出现即需要解释」的词，避免满屏问号。 */
export const DEFAULT_TERM_ALIASES: Record<string, string> = {
  'OpenClaw': 'openclaw',
  'Agent': 'agent',
  '个人代理': 'agent',
  'Personal Agent': 'agent',
  'MCP': 'mcp',
  'LLM': 'llm',
  'Cron': 'triggerCron',
  'Sandbox': 'sandbox',
  'Worktree': 'worktree',
  'Skill': 'skill',
  'Runner': 'runner',
  'API Token': 'apiToken',
  'Token': 'apiToken',
  'Webhook': 'webhook',
  'Kanban': 'kanban',
  'PR': 'pr',
  'API': 'api',
  'SDK': 'sdk',
  'CLI': 'cli',
  'SSE': 'sse',
  'OAuth': 'oauth',
  'JWT': 'jwt',
  'HTTP': 'http',
  'JSON': 'json',
  'RAG': 'rag',
  'SLA': 'sla',
  'DoD': 'dod',
  '沙箱': 'sandbox',
  '工作树': 'worktree',
  '租约': 'lease',
  '自治等级': 'autonomy',
  '上下文规则': 'contextRule',
  '任务编排': 'orchestration',
  '审批队列': 'approvalQueue',
  '审计事件': 'auditEvent',
  '权限': 'permission',
  '角色': 'role',
  '自定义提示词': 'customPrompt',
}

/** 拉丁字母术语需要整词匹配（避免 API 命中 APIS 之类碎片）；中文术语直接子串匹配。 */
const LATIN_ONLY = /^[\x20-\x7e]+$/

/** `词:glossary键` 形式的自定义条目，或纯 `词`（自动查别名表） */
export type TermSpec = string

export interface TermTextProps {
  /** 要标注的文案；非字符串时原样渲染（children 优先） */
  text?: ReactNode
  /** 追加/覆盖的术语，形如 `Agent:agent` 或 `Agent`（取默认别名表） */
  terms?: TermSpec[]
  /** 只标注这些 glossary 键（其余保持原文） */
  only?: string[]
  /** 关闭标注，用于需要原样输出的场景 */
  disabled?: boolean
  className?: string
}

interface ResolvedTerm {
  display: string
  key: string
  latin: boolean
}

function resolveTerms(terms: TermSpec[] | undefined, only: string[] | undefined): ResolvedTerm[] {
  const merged = new Map<string, ResolvedTerm>()
  for (const [display, key] of Object.entries(DEFAULT_TERM_ALIASES)) {
    merged.set(display, { display, key, latin: LATIN_ONLY.test(display) })
  }
  for (const spec of terms ?? []) {
    const [displayPart, keyPart] = spec.split(':')
    const display = displayPart.trim()
    if (!display) continue
    merged.set(display, {
      display,
      key: (keyPart ?? DEFAULT_TERM_ALIASES[display] ?? display).trim(),
      latin: LATIN_ONLY.test(display),
    })
  }
  const all = [...merged.values()]
  const filtered = only?.length ? all.filter((t) => only.includes(t.key)) : all
  // 长词优先，避免「API Token」被「API」先吃掉
  return filtered.sort((a, b) => b.display.length - a.display.length)
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 纯函数拆分：把文案切成片段，术语首次出现处打上 `{ kind: 'term' }` 标记。
 * 抽成导出便于单测直接断言，不必渲染。
 */
export function splitTermText(
  text: string,
  terms: ResolvedTerm[],
  hasGlossary: (key: string) => boolean,
): Array<{ text: string; key?: string }> {
  const active = terms.filter((t) => hasGlossary(t.key))
  if (!active.length) return [{ text }]
  const pattern = active.map((t) => t.latin ? `\\b${escapeRe(t.display)}\\b` : escapeRe(t.display)).join('|')
  const re = new RegExp(pattern, 'g')
  const seen = new Set<string>()
  const parts: Array<{ text: string; key?: string }> = []
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const hit = m[0]
    const term = active.find((t) => t.display === hit)
    if (!term || seen.has(term.key)) continue
    seen.add(term.key)
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: hit, key: term.key })
    last = m.index + hit.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

export function TermText({ text, terms, only, disabled = false, className }: TermTextProps) {
  const { tc } = usePageTranslation('common')
  const resolved = useMemo(() => resolveTerms(terms, only), [terms, only])

  if (disabled || typeof text !== 'string' || !text.trim()) {
    return <>{text}</>
  }

  const parts = splitTermText(text, resolved, (key) => tc(`glossary.${key}`) !== `glossary.${key}`)
  const firstTerm = parts.findIndex((p) => p.key !== undefined)
  if (firstTerm === -1) return <>{text}</>

  return (
    <span className={className ? `ui-term-text ${className}` : 'ui-term-text'}>
      {parts.map((p, i) =>
        p.key ? (
          <Tips key={i} label={p.text} term={p.key} size="small" />
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </span>
  )
}

export default TermText
