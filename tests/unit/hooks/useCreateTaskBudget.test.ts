/**
 * buildBudget 边界语义（预算 v2）：
 * - 空表单 → 旧字段与 v2 budget 都为 null（表示不限），不臆造策略；
 * - 只有 token → 只传 token，策略默认 report；
 * - 分钟正确换算成秒；
 * - 选了 stop 且无预算 → 仍不传策略（避免无意义默认）；
 * - v2 输出包含 max/min/cost/turns，且与旧字段同源。
 */
import { describe, expect, it } from 'vitest'
import { buildBudget } from '../../../src/hooks/useCreateTask'

describe('buildBudget', () => {
  it('empty form sends nulls', () => {
    expect(buildBudget({})).toEqual({
      token_budget: null, time_budget_seconds: null, budget_policy: null, budget: null,
    })
  })

  it('tokens only, default report policy', () => {
    const b = buildBudget({ token_budget: 50000 })
    expect(b.token_budget).toBe(50000)
    expect(b.time_budget_seconds).toBeNull()
    expect(b.budget_policy).toEqual({ on_overrun: 'report' })
    expect(b.budget).toEqual({ tokens_max: 50000, on_overrun: 'report' })
  })

  it('minutes convert to seconds', () => {
    const b = buildBudget({ time_budget_minutes: 30 })
    expect(b.time_budget_seconds).toBe(1800)
    expect(b.budget).toEqual({ time_seconds_max: 1800, on_overrun: 'report' })
  })

  it('stop policy and note carried', () => {
    const b = buildBudget({
      token_budget: 1000, budget_on_overrun: 'stop', budget_note: '  先做核心  ',
    })
    expect(b.budget_policy).toEqual({ on_overrun: 'stop', note: '先做核心' })
    expect(b.budget).toEqual({ tokens_max: 1000, on_overrun: 'stop', note: '先做核心' })
  })

  it('stop without any budget still no policy', () => {
    const b = buildBudget({ budget_on_overrun: 'stop' })
    expect(b.budget_policy).toBeNull()
    expect(b.budget).toBeNull()
  })

  it('ask policy and cost/turns/min are carried into v2', () => {
    const b = buildBudget({
      budget_on_overrun: 'ask',
      budget_cost_usd: 3,
      budget_turns: 20,
      budget_tokens_min: 20000,
      budget_minutes_min: 10,
    })
    expect(b.budget_policy?.on_overrun).toBe('ask')
    expect(b.budget).toMatchObject({
      cost_usd_max: 3,
      turns_max: 20,
      tokens_min: 20000,
      time_seconds_min: 600,
      on_overrun: 'ask',
    })
    // 只有下限没有上限时，旧字段仍为 null（旧客户端不会误以为有上限）
    expect(b.token_budget).toBeNull()
    expect(b.time_budget_seconds).toBeNull()
  })

  it('floor-only form still produces budget but no legacy max', () => {
    const b = buildBudget({ budget_tokens_min: 5000 })
    expect(b.budget).toEqual({ tokens_min: 5000, on_overrun: 'report' })
    expect(b.token_budget).toBeNull()
  })
})
