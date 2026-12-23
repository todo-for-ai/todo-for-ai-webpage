import dayjs from 'dayjs'
import type { ClientSessionBudget, ClientSessionState } from '../../api/clientSessions'

export const STATE_META: Record<string, { label: string; color: string }> = {
  starting: { label: '启动中', color: 'blue' },
  running: { label: '运行中', color: 'processing' },
  waiting: { label: '等待中', color: 'cyan' },
  idle: { label: '空闲', color: 'cyan' },
  completed: { label: '已完成', color: 'green' },
  failed: { label: '失败', color: 'red' },
  stopped: { label: '已停止', color: 'default' },
  stale: { label: '失联', color: 'orange' },
}

export function stateMeta(state: ClientSessionState) {
  return STATE_META[state] || { label: state || '未知', color: 'default' }
}

export function isTerminalState(state: ClientSessionState): boolean {
  return state === 'completed' || state === 'failed' || state === 'stopped'
}

export const EVENT_KIND_META: Record<string, { label: string; color: string }> = {
  prompt: { label: '任务', color: 'blue' },
  auto_continue: { label: '续跑', color: 'cyan' },
  user_message: { label: '消息', color: 'blue' },
  assistant: { label: '回复', color: 'geekblue' },
  tool_use: { label: '工具调用', color: 'cyan' },
  tool_result: { label: '工具完成', color: 'green' },
  init: { label: '会话启动', color: 'blue' },
  text: { label: '输出', color: 'geekblue' },
  result: { label: '完成', color: 'green' },
  error: { label: '错误', color: 'red' },
  command: { label: '指令', color: 'orange' },
  takeover: { label: '人类接管', color: 'orange' },
  handback: { label: '交还自动', color: 'green' },
  note: { label: '记录', color: 'default' },
}

export function eventKindMeta(kind: string) {
  return EVENT_KIND_META[kind] || { label: kind || '事件', color: 'default' }
}

const CLIENT_LABEL: Record<string, string> = {
  claude_code: 'Claude Code',
  'claude-code': 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  cursor: 'Cursor',
  custom: '自定义',
}

export function clientLabel(key?: string | null): string {
  if (!key) return '未知客户端'
  return CLIENT_LABEL[key] || key
}

export const COMMAND_KIND_LABEL: Record<string, string> = {
  message: '消息',
  interrupt: '中断',
  stop: '停止',
  resume: '恢复续跑',
  takeover: '人类接管',
  handback: '交还自动',
  budget: '预算',
}

export const COMMAND_STATUS_META: Record<string, { label: string; color: string }> = {
  pending: { label: '等待下发', color: 'orange' },
  delivered: { label: '已送达', color: 'cyan' },
  done: { label: '已执行', color: 'green' },
  failed: { label: '执行失败', color: 'red' },
  ignored: { label: '已忽略', color: 'default' },
}

export function formatTime(value?: string | null, withDate = false): string {
  if (!value) return '-'
  const d = dayjs(value)
  if (!d.isValid()) return value
  return d.format(withDate ? 'MM-DD HH:mm:ss' : 'HH:mm:ss')
}

export function formatDuration(seconds?: number | null): string {
  if (seconds == null || Number.isNaN(seconds)) return '不限'
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h${m > 0 ? `${m}m` : ''}`
  if (m > 0) return `${m}m${s > 0 ? `${s}s` : ''}`
  return `${s}s`
}

export function formatTokens(tokens?: number | null): string {
  if (tokens == null) return '不限'
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`
  if (tokens >= 10_000) return `${(tokens / 1000).toFixed(1)}k`
  return String(tokens)
}

export function formatCost(cost?: number | null): string {
  if (cost == null) return '不限'
  return `$${Number(cost).toFixed(4)}`
}

export interface BudgetLine {
  key: 'time' | 'token' | 'cost'
  label: string
  usedText: string
  limitText: string
  percent: number
  exceeded: boolean
  active: boolean
}

export function budgetLines(budget: ClientSessionBudget): BudgetLine[] {
  const pct = (used: number, limit: number | null) => {
    if (limit == null || limit <= 0) return 0
    return Math.min(100, Math.max(0, (used / limit) * 100))
  }
  return [
    {
      key: 'time',
      label: '时间',
      usedText: formatDuration(budget.used_seconds),
      limitText: formatDuration(budget.time_budget_seconds),
      percent: pct(budget.used_seconds, budget.time_budget_seconds),
      exceeded: budget.time_exceeded,
      active: budget.time_budget_seconds != null,
    },
    {
      key: 'token',
      label: 'Token',
      usedText: formatTokens(budget.used_tokens),
      limitText: formatTokens(budget.token_budget),
      percent: pct(budget.used_tokens, budget.token_budget),
      exceeded: budget.token_exceeded,
      active: budget.token_budget != null,
    },
    {
      key: 'cost',
      label: '费用',
      usedText: `$${Number(budget.used_cost_usd || 0).toFixed(4)}`,
      limitText: formatCost(budget.cost_budget_usd),
      percent: pct(budget.used_cost_usd, budget.cost_budget_usd),
      exceeded: budget.cost_exceeded,
      active: budget.cost_budget_usd != null,
    },
  ]
}

export function progressColor(line: BudgetLine): string {
  if (line.exceeded) return '#ff4d4f'
  if (line.percent >= 80) return '#fa8c16'
  return '#1677ff'
}

/** 毫秒级耗时展示（兼容已有进程元数据格式）。 */
export function formatDurationMs(ms: unknown): string {
  const value = typeof ms === 'number' ? ms : Number(ms)
  if (!Number.isFinite(value) || value < 0) return '-'
  if (value < 1000) return `${Math.round(value)} ms`
  const seconds = value / 1000
  if (seconds < 60) return `${seconds.toFixed(1)} 秒`
  return `${Math.floor(seconds / 60)} 分 ${Math.round(seconds % 60)} 秒`
}

/** 把进程退出元数据里的 usage 整理成一行。 */
export function formatUsageSummary(usage: unknown): string {
  if (!usage || typeof usage !== 'object') return ''
  const data = usage as Record<string, unknown>
  const parts: string[] = []
  if (data.input_tokens !== undefined) parts.push(`输入 ${data.input_tokens}`)
  if (data.output_tokens !== undefined) parts.push(`输出 ${data.output_tokens}`)
  if (data.total_tokens !== undefined) parts.push(`合计 ${data.total_tokens}`)
  if (data.cost_usd !== undefined) parts.push(`$${data.cost_usd}`)
  return parts.join(' / ')
}

/** PID / 主机 / 托管进程 摘要。 */
export function processSummary(detail: {
  pid?: number | null
  metadata?: Record<string, unknown> | null
}): string {
  const meta = detail.metadata || {}
  const parts: string[] = []
  if (detail.pid !== null && detail.pid !== undefined) parts.push(`PID ${detail.pid}`)
  if (typeof meta.host === 'string' && meta.host) parts.push(`主机 ${meta.host}`)
  if (meta.process_managed) parts.push('托管进程')
  return parts.length > 0 ? parts.join(' · ') : '-'
}

/** 把工具入参压成一行摘要，避免时间线被长 JSON 撑开。 */
export function summarizeToolInput(input?: Record<string, unknown> | null): string {
  if (!input || Object.keys(input).length === 0) return ''
  try {
    const text = JSON.stringify(input)
    return text.length > 160 ? `${text.slice(0, 160)}…` : text
  } catch {
    return ''
  }
}
