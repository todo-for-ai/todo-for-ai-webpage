import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { message } from 'antd'

const api = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  listEvents: vi.fn(),
  listCommands: vi.fn(),
  sendMessage: vi.fn(),
  interrupt: vi.fn(),
  stop: vi.fn(),
  resume: vi.fn(),
  updateBudget: vi.fn(),
}))
vi.mock('../../../src/api/clientSessions', () => ({ clientSessionsApi: api }))

import { useClientSessions } from '../../../src/pages/client-sessions/useClientSessions'
import SessionList from '../../../src/pages/client-sessions/SessionList'
import type { ClientSession, ClientSessionEvent } from '../../../src/api/clientSessions'

function makeSession(key = 'k1'): ClientSession {
  return {
    id: 1,
    session_key: key,
    client: 'claude_code',
    task_id: null,
    project_id: null,
    title: '测试会话',
    cwd: '/tmp/work',
    pid: 100,
    model: 'claude',
    state: 'running',
    effective_state: 'running',
    progress_percent: 10,
    progress_note: '执行中',
    metadata: {},
    budget: {
      time_budget_seconds: 3600,
      token_budget: 100000,
      cost_budget_usd: 1,
      used_seconds: 10,
      used_tokens: 1000,
      used_cost_usd: 0.05,
      remaining_seconds: 3590,
      remaining_tokens: 99000,
      remaining_cost_usd: 0.95,
      time_exceeded: false,
      token_exceeded: false,
      cost_exceeded: false,
      exceeded: false,
      has_budget: true,
      policy: 'pause',
    },
    started_at: '2026-12-23T10:00:00',
    last_heartbeat_at: '2026-12-23T10:01:00',
    ended_at: null,
    created_at: '2026-12-23T10:00:00',
    updated_at: '2026-12-23T10:01:00',
  }
}

const ev1: ClientSessionEvent = {
  id: 1, session_key: 'k1', kind: 'prompt', message: '开始', percent: 0,
  state: 'running', tool_name: null, tool_input: null, usage: null, created_at: '2026-12-23T10:00:01',
}
const ev2: ClientSessionEvent = {
  id: 2, session_key: 'k1', kind: 'assistant', message: 'OK', percent: 10,
  state: 'running', tool_name: null, tool_input: null, usage: null, created_at: '2026-12-23T10:00:02',
}
const ev3: ClientSessionEvent = {
  id: 3, session_key: 'k1', kind: 'result', message: '完成', percent: 100,
  state: 'idle', tool_name: null, tool_input: null, usage: { cost_usd: 0.05 }, created_at: '2026-12-23T10:00:03',
}

describe('useClientSessions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.list.mockResolvedValue({ items: [makeSession()], total: 1, offset: 0, limit: 100, summary: { running: 1 }, stale_seconds: 90 })
    api.get.mockResolvedValue(makeSession())
    api.listEvents.mockResolvedValue({ items: [ev1, ev2], last_id: 2, has_more: false })
    api.listCommands.mockResolvedValue({ items: [], last_id: 0, has_more: false })
    api.sendMessage.mockResolvedValue({})
    api.updateBudget.mockResolvedValue({})
    vi.spyOn(message, 'success').mockImplementation(() => undefined as never)
    vi.spyOn(message, 'warning').mockImplementation(() => undefined as never)
    vi.spyOn(message, 'error').mockImplementation(() => undefined as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('首屏加载列表并自动选中第一个会话，拉取详情/事件/指令', async () => {
    const onKeyChange = vi.fn()
    const { result } = renderHook(() => useClientSessions({ onKeyChange }))
    await waitFor(() => expect(result.current.detail).toBeTruthy())
    expect(result.current.sessions).toHaveLength(1)
    expect(result.current.selectedKey).toBe('k1')
    expect(onKeyChange).toHaveBeenCalledWith('k1')
    expect(result.current.events.map((e) => e.id)).toEqual([1, 2])
    expect(result.current.summary).toEqual({ running: 1 })
  })

  it('增量事件合并去重，只拉新事件', async () => {
    const { result } = renderHook(() => useClientSessions())
    await waitFor(() => expect(result.current.events).toHaveLength(2))
    expect(api.listEvents).toHaveBeenLastCalledWith('k1', 0, 200)
    api.listEvents.mockResolvedValue({ items: [ev2, ev3], last_id: 3, has_more: false })
    await act(async () => {
      await result.current.refresh()
    })
    expect(api.listEvents).toHaveBeenLastCalledWith('k1', 2, 200)
    expect(result.current.events.map((e) => e.id)).toEqual([1, 2, 3])
  })

  it('发送消息转发到接口并刷新；空消息只提示不调用', async () => {
    const { result } = renderHook(() => useClientSessions())
    await waitFor(() => expect(result.current.detail).toBeTruthy())
    expect(await result.current.sendMessage('   ')).toBe(false)
    expect(api.sendMessage).not.toHaveBeenCalled()
    expect(message.warning).toHaveBeenCalled()

    let ok = false
    await act(async () => {
      ok = await result.current.sendMessage('  继续干  ')
    })
    expect(ok).toBe(true)
    expect(api.sendMessage).toHaveBeenCalledWith('k1', '继续干')
    expect(message.success).toHaveBeenCalledWith('消息已发送，等待本地会话响应')
  })

  it('预算追加走 updateBudget 指令', async () => {
    const { result } = renderHook(() => useClientSessions())
    await waitFor(() => expect(result.current.detail).toBeTruthy())
    await act(async () => {
      await result.current.updateBudget({ add_cost_usd: 0.5, budget_policy: 'pause' })
    })
    expect(api.updateBudget).toHaveBeenCalledWith('k1', { add_cost_usd: 0.5, budget_policy: 'pause' })
  })

  it('列表加载失败展示错误信息', async () => {
    api.list.mockRejectedValueOnce(new Error('网络错误'))
    const { result } = renderHook(() => useClientSessions())
    await waitFor(() => expect(result.current.listError).toBe('网络错误'))
    expect(result.current.listLoading).toBe(false)
  })

  it('SessionList 空态给出接入提示', () => {
    render(
      <SessionList
        sessions={[]}
        summary={{}}
        selectedKey=""
        loading={false}
        error=""
        onSelect={() => {}}
        onRefresh={() => {}}
      />
    )
    expect(screen.getByText(/暂无 Claude Code 会话/)).toBeInTheDocument()
  })
})
