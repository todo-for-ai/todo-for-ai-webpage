import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'

const { agentsApi } = vi.hoisted(() => ({
  agentsApi: {
    getSandboxDashboard: vi.fn(async () => ({})),
    getSandboxViolationTrend: vi.fn(async () => ({})),
    getSandboxViolationsByAgent: vi.fn(async () => ({})),
    getSandboxTemplateUsage: vi.fn(async () => ({})),
    getCollaborationGraphTimeline: vi.fn(async () => ({})),
    getSecurityEvents: vi.fn(async () => ({ items: [] })),
    getSecurityEventsDailyTrend: vi.fn(async () => ({})),
    getSecurityEventsByAgent: vi.fn(async () => ({})),
    exportSecurityEvents: vi.fn(async () => ''),
  },
}))

vi.mock('../../../src/api/agents', () => ({ agentsApi }))

import { useSecurityPanel } from '../../../src/pages/dashboard/hooks/useSecurityPanel'

describe('useSecurityPanel 安全事件筛选', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    agentsApi.getSecurityEvents.mockImplementation(async () => ({ items: [] }))
    agentsApi.getSecurityEventsDailyTrend.mockImplementation(async () => ({}))
    agentsApi.getSecurityEventsByAgent.mockImplementation(async () => ({}))
  })

  afterEach(() => {
    cleanup()
  })

  it('切换严重度等条件时保留当前事件类型筛选', async () => {
    const setCollabTimeline = vi.fn()
    const { result } = renderHook(() => useSecurityPanel({ setCollabTimeline }))
    await waitFor(() => expect(agentsApi.getSecurityEvents).toHaveBeenCalled())

    act(() => {
      result.current.setSecurityFilter('sandbox_violation')
      void result.current.loadSecurityEvents('sandbox_violation')
    })
    await waitFor(() =>
      expect(agentsApi.getSecurityEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ event_type: 'sandbox_violation' })
      )
    )

    act(() => {
      result.current.setSecuritySeverity('high')
    })
    await waitFor(() =>
      expect(agentsApi.getSecurityEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ event_type: 'sandbox_violation', severity: 'high' })
      )
    )
  })

  it('显式传空字符串可清空事件类型筛选', async () => {
    const setCollabTimeline = vi.fn()
    const { result } = renderHook(() => useSecurityPanel({ setCollabTimeline }))
    await waitFor(() => expect(agentsApi.getSecurityEvents).toHaveBeenCalled())

    act(() => {
      result.current.setSecurityFilter('sandbox_violation')
      void result.current.loadSecurityEvents('sandbox_violation')
    })
    await waitFor(() =>
      expect(agentsApi.getSecurityEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ event_type: 'sandbox_violation' })
      )
    )

    act(() => {
      result.current.setSecurityFilter('')
      void result.current.loadSecurityEvents('')
    })
    await waitFor(() => {
      const lastCall = agentsApi.getSecurityEvents.mock.calls.at(-1)?.[0]
      expect(lastCall?.event_type).toBeUndefined()
    })
  })

  it('silent 刷新不点亮 loading 且仍更新事件数据', async () => {
    const setCollabTimeline = vi.fn()
    const { result } = renderHook(() => useSecurityPanel({ setCollabTimeline }))
    await waitFor(() => expect(agentsApi.getSecurityEvents).toHaveBeenCalled())
    agentsApi.getSecurityEvents.mockResolvedValueOnce({ items: [{ id: 'from-sse' }] })
    await act(async () => {
      await result.current.loadSecurityEvents(undefined, { silent: true })
    })
    expect(result.current.securityLoading).toBe(false)
    expect(result.current.securityEvents).toEqual([{ id: 'from-sse' }])
  })

  it('过期请求晚返回时不覆盖更新筛选的结果', async () => {
    type SecurityResult = { items: Array<{ id: string }> }
    let resolveOld: (value: SecurityResult) => void = () => {}
    let resolveNew: (value: SecurityResult) => void = () => {}
    const oldRequest = new Promise<SecurityResult>((resolve) => { resolveOld = resolve })
    const newRequest = new Promise<SecurityResult>((resolve) => { resolveNew = resolve })
    agentsApi.getSecurityEvents.mockImplementation((params: Record<string, unknown> | undefined) => {
      if (params?.event_type === 'old') return oldRequest
      if (params?.event_type === 'new') return newRequest
      return Promise.resolve({ items: [] })
    })

    const setCollabTimeline = vi.fn()
    const { result } = renderHook(() => useSecurityPanel({ setCollabTimeline }))
    await waitFor(() => expect(agentsApi.getSecurityEvents).toHaveBeenCalled())

    act(() => {
      void result.current.loadSecurityEvents('old')
      void result.current.loadSecurityEvents('new')
    })
    resolveNew({ items: [{ id: 'new' }] })
    await waitFor(() => expect(result.current.securityEvents).toEqual([{ id: 'new' }]))

    resolveOld({ items: [{ id: 'old' }] })
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(result.current.securityEvents).toEqual([{ id: 'new' }])
  })
})
