import { describe, expect, it } from 'vitest'
import type { ClientSessionBudget } from '../../../src/api/clientSessions'
import {
  budgetLines,
  formatDuration,
  formatTokens,
  isTerminalState,
  progressColor,
  stateMeta,
  summarizeToolInput,
} from '../../../src/pages/client-sessions/format'

const baseBudget: ClientSessionBudget = {
  time_budget_seconds: 3600,
  token_budget: 100000,
  cost_budget_usd: 1.5,
  used_seconds: 120,
  used_tokens: 25000,
  used_cost_usd: 0.25,
  remaining_seconds: 3480,
  remaining_tokens: 75000,
  remaining_cost_usd: 1.25,
  time_exceeded: false,
  token_exceeded: false,
  cost_exceeded: false,
  exceeded: false,
  has_budget: true,
  policy: 'pause',
}

describe('client-sessions format', () => {
  it('状态映射与终态判断', () => {
    expect(stateMeta('running').color).toBe('processing')
    expect(stateMeta('stale').label).toBe('失联')
    expect(stateMeta('unknown').label).toBe('unknown')
    expect(isTerminalState('stopped')).toBe(true)
    expect(isTerminalState('running')).toBe(false)
  })

  it('时长/Token 格式化', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(125)).toBe('2m5s')
    expect(formatDuration(7200)).toBe('2h')
    expect(formatDuration(null)).toBe('不限')
    expect(formatTokens(999)).toBe('999')
    expect(formatTokens(25000)).toBe('25.0k')
    expect(formatTokens(1200000)).toBe('1.20M')
    expect(formatTokens(null)).toBe('不限')
  })

  it('预算三条线及颜色阈值', () => {
    const lines = budgetLines(baseBudget)
    expect(lines.map((l) => l.key)).toEqual(['time', 'token', 'cost'])
    const token = lines[1]
    expect(token.limitText).toBe('100.0k')
    expect(token.percent).toBeCloseTo(25)
    expect(progressColor(token)).toBe('#1677ff')
    const near = budgetLines({ ...baseBudget, used_tokens: 90000 })[1]
    expect(progressColor(near)).toBe('#fa8c16')
    const over = budgetLines({ ...baseBudget, used_tokens: 120000, token_exceeded: true })[1]
    expect(progressColor(over)).toBe('#ff4d4f')
  })

  it('未设置预算显示不限', () => {
    const lines = budgetLines({
      ...baseBudget,
      time_budget_seconds: null,
      token_budget: null,
      cost_budget_usd: null,
      has_budget: false,
    })
    expect(lines.every((l) => l.active === false)).toBe(true)
    expect(lines.every((l) => l.limitText === '不限')).toBe(true)
  })

  it('工具入参摘要截断', () => {
    expect(summarizeToolInput(null)).toBe('')
    expect(summarizeToolInput({ command: 'ls' })).toBe('{"command":"ls"}')
    const long = summarizeToolInput({ command: 'x'.repeat(200) })
    expect(long.endsWith('…')).toBe(true)
    expect(long.length).toBe(161)
  })
})
