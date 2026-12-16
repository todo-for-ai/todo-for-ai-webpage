import { describe, expect, it, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

/**
 * 回归：记忆召回必须能拿到非空结果。
 * - 后端只在 /agents/personal/context 带 query 时召回；
 * - 页面搜索框回车必须把关键词同时传给记忆列表与 context，
 *   否则「记忆召回」面板永远为空（此前 usePersonalAgent 恒传 undefined）。
 *
 * vi.mock 的工厂会被提升到文件顶部，所以假 API 必须在工厂内部用
 * vi.hoisted 创建，否则会撞上 TDZ（Cannot access 'api' before initialization）。
 */

const { api } = vi.hoisted(() => ({
  api: {
    getMyAgent: vi.fn(),
    getContext: vi.fn(),
    listMemories: vi.fn(),
    discover: vi.fn(),
    listDelegations: vi.fn(),
    listMessages: vi.fn(),
    readMessages: vi.fn(),
    updateMyAgent: vi.fn(),
    addMemory: vi.fn(),
    forgetMemory: vi.fn(),
    message: vi.fn(),
    createDelegation: vi.fn(),
    decideDelegation: vi.fn(),
    cancelDelegation: vi.fn(),
  },
}))

vi.mock('../../../src/api/personalAgent', () => ({
  personalAgentApi: api,
}))

vi.mock('../../../src/hooks/useCollaborationSSE', () => ({
  useCollaborationSSE: () => undefined,
}))

import { usePersonalAgent } from '../../../src/pages/personal-agent/usePersonalAgent'

const RECALL_HIT = {
  kind: '用户记忆',
  title: '部署偏好',
  snippet: '先跑 smoke:pages',
  scope: '用户记忆',
}

function emptyContext(hits: unknown[] = []) {
  return {
    personal_agent: { persona: null },
    pending_delegations: { incoming: 0, outgoing: 0 },
    memories: [],
    memory_hits: hits,
  }
}

describe('usePersonalAgent memory recall', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getMyAgent.mockResolvedValue({ id: 1, agent_id: 2, workspace_id: 3 })
    api.getContext.mockResolvedValue(emptyContext())
    api.listMemories.mockResolvedValue({ items: [], total: 0 })
    api.discover.mockResolvedValue({ items: [], total: 0 })
    api.listDelegations.mockResolvedValue({ items: [], total: 0 })
    api.listMessages.mockResolvedValue({ items: [], unread_count: 0 })
  })

  it('初始加载不传 query（没有关键词时不请求召回）', async () => {
    const { result } = renderHook(() => usePersonalAgent())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(api.getContext).toHaveBeenCalledWith(undefined, 10)
  })

  it('搜索记忆时把关键词传给 context 并刷新召回命中', async () => {
    const { result } = renderHook(() => usePersonalAgent())
    await waitFor(() => expect(result.current.loading).toBe(false))

    api.getContext.mockResolvedValueOnce(emptyContext([RECALL_HIT]))

    await act(async () => {
      await result.current.searchMemories('smoke')
    })

    expect(api.listMemories).toHaveBeenLastCalledWith({ query: 'smoke', limit: 50 })
    expect(api.getContext).toHaveBeenLastCalledWith('smoke', 10)
    expect(result.current.context?.memory_hits).toHaveLength(1)
    expect(result.current.context?.memory_hits?.[0].title).toBe('部署偏好')
  })

  it('后续刷新沿用上次的召回关键词，不会把召回面板清空', async () => {
    const { result } = renderHook(() => usePersonalAgent())
    await waitFor(() => expect(result.current.loading).toBe(false))

    api.getContext.mockResolvedValue(emptyContext([RECALL_HIT]))
    await act(async () => {
      await result.current.searchMemories('smoke')
    })

    await act(async () => {
      await result.current.refreshAll()
    })

    expect(api.getContext).toHaveBeenLastCalledWith('smoke', 10)
    expect(result.current.context?.memory_hits).toHaveLength(1)
  })

  it('清空搜索框后刷新不再请求召回', async () => {
    const { result } = renderHook(() => usePersonalAgent())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.searchMemories('smoke')
    })
    api.getContext.mockResolvedValue(emptyContext())

    await act(async () => {
      await result.current.searchMemories('')
    })
    await act(async () => {
      await result.current.refreshAll()
    })

    expect(api.getContext).toHaveBeenLastCalledWith(undefined, 10)
    expect(result.current.context?.memory_hits).toHaveLength(0)
  })
})
