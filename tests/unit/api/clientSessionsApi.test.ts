import { describe, expect, it, vi, beforeEach } from 'vitest'

const apiClient = vi.hoisted(() => ({
  get: vi.fn(async () => ({})),
  post: vi.fn(async () => ({})),
  put: vi.fn(async () => ({})),
  delete: vi.fn(async () => ({})),
}))
vi.mock('../../../src/api/client/index.js', () => ({ apiClient }))

import { clientSessionsApi } from '../../../src/api/clientSessions'

describe('clientSessionsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('列表查询拼接可选过滤条件', async () => {
    await clientSessionsApi.list({ active_only: true, state: 'running', limit: 20 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/client-sessions?state=running&active_only=1&limit=20'
    )
  })

  it('详情/事件/指令路径对 session_key 编码', async () => {
    await clientSessionsApi.get('a/b', 30)
    await clientSessionsApi.listEvents('a/b', 7, 50)
    await clientSessionsApi.listCommands('a/b', 10)
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/client-sessions/a%2Fb?event_limit=30')
    expect(apiClient.get).toHaveBeenNthCalledWith(
      2, '/client-sessions/a%2Fb/events?after_id=7&limit=50'
    )
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/client-sessions/a%2Fb/commands?limit=10')
  })

  it('接管指令统一走 commands POST', async () => {
    await clientSessionsApi.sendMessage('k1', '继续执行')
    await clientSessionsApi.interrupt('k1', '手动中断')
    await clientSessionsApi.stop('k1')
    await clientSessionsApi.resume('k1')
    await clientSessionsApi.updateBudget('k1', { add_cost_usd: 0.5, budget_policy: 'pause' })
    const posts = apiClient.post.mock.calls
    expect(posts[0]).toEqual(['/client-sessions/k1/commands', { kind: 'message', payload: { text: '继续执行' } }])
    expect(posts[1]).toEqual(['/client-sessions/k1/commands', { kind: 'interrupt', payload: { reason: '手动中断' } }])
    expect(posts[2][1]).toMatchObject({ kind: 'stop' })
    expect(posts[3][1]).toMatchObject({ kind: 'resume' })
    expect(posts[4]).toEqual([
      '/client-sessions/k1/commands',
      { kind: 'budget', payload: { add_cost_usd: 0.5, budget_policy: 'pause' } },
    ])
  })
})
