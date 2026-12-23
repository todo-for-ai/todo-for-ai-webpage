import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'

class MockEventSource {
  static instances: MockEventSource[] = []
  url: string
  closed = false
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: ((event: unknown) => void) | null = null

  constructor(url: string) {
    this.url = url
    MockEventSource.instances.push(this)
  }

  close() {
    this.closed = true
  }

  emit(data: string) {
    this.onmessage?.({ data })
  }

  fail() {
    this.onerror?.(new Event('error'))
  }
}

import { useCollaborationSSE } from '../../../src/hooks/useCollaborationSSE'

interface TestSSEEvent {
  event_type: string
  payload: Record<string, unknown>
}
type TestCallback = (event: TestSSEEvent) => void

describe('useCollaborationSSE 共享订阅', () => {
  beforeEach(() => {
    MockEventSource.instances = []
    vi.stubGlobal('EventSource', MockEventSource)
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('同页多个订阅方共享一条 EventSource，回调更新不重连，全部卸载后关闭', () => {
    const first = vi.fn()
    const firstNext = vi.fn()
    const second = vi.fn()

    const h1 = renderHook(
      ({ cb }: { cb: TestCallback }) => useCollaborationSSE({ onEvent: cb }),
      { initialProps: { cb: first as TestCallback } }
    )
    expect(MockEventSource.instances).toHaveLength(1)

    const h2 = renderHook(
      ({ cb }: { cb: TestCallback }) => useCollaborationSSE({ onEvent: cb }),
      { initialProps: { cb: second as TestCallback } }
    )
    expect(MockEventSource.instances).toHaveLength(1)

    // 渲染重建传入新的回调引用，不应重连
    h1.rerender({ cb: firstNext })
    expect(MockEventSource.instances).toHaveLength(1)

    act(() => {
      MockEventSource.instances[0].emit(JSON.stringify({ event_type: 'task_updated', payload: { id: 1 } }))
    })
    expect(first).not.toHaveBeenCalled()
    expect(firstNext).toHaveBeenCalledWith({ event_type: 'task_updated', payload: { id: 1 } })
    expect(second).toHaveBeenCalledWith({ event_type: 'task_updated', payload: { id: 1 } })

    h1.unmount()
    expect(MockEventSource.instances[0].closed).toBe(false)
    h2.unmount()
    expect(MockEventSource.instances[0].closed).toBe(true)
  })

  it('单个订阅方抛错不影响同页其他订阅方，畸形帧被忽略', () => {
    const broken = vi.fn(() => { throw new Error('boom') })
    const healthy = vi.fn()
    const h1 = renderHook(() => useCollaborationSSE({ onEvent: broken }))
    const h2 = renderHook(() => useCollaborationSSE({ onEvent: healthy }))
    const source = MockEventSource.instances[0]

    expect(() => act(() => source.emit('{bad json'))).not.toThrow()
    expect(healthy).not.toHaveBeenCalled()

    act(() => source.emit(JSON.stringify({ event_type: 'conflicts_detected', payload: {} })))
    expect(broken).toHaveBeenCalledTimes(1)
    expect(healthy).toHaveBeenCalledTimes(1)
    h1.unmount()
    h2.unmount()
  })

  it('断线按退避重连，收到消息后重置退避', () => {
    vi.useFakeTimers()
    const hook = renderHook(() => useCollaborationSSE({ onEvent: vi.fn() }))
    const first = MockEventSource.instances[0]

    act(() => first.fail())
    expect(first.closed).toBe(true)
    expect(MockEventSource.instances).toHaveLength(1)

    act(() => { vi.advanceTimersByTime(999) })
    expect(MockEventSource.instances).toHaveLength(1)
    act(() => { vi.advanceTimersByTime(1) })
    expect(MockEventSource.instances).toHaveLength(2)

    act(() => MockEventSource.instances[1].emit(JSON.stringify({ event_type: 'ok', payload: {} })))
    act(() => MockEventSource.instances[1].fail())
    act(() => { vi.advanceTimersByTime(1000) })
    expect(MockEventSource.instances).toHaveLength(3)

    hook.unmount()
  })

  it('SSE URL 通过查询参数携带登录 JWT（EventSource 无法设置 Authorization 头）', () => {
    localStorage.setItem('auth_token', 'fake+jwt/token')
    renderHook(() => useCollaborationSSE({ onEvent: vi.fn() }))
    expect(MockEventSource.instances).toHaveLength(1)
    expect(MockEventSource.instances[0].url).toBe(
      '/todo-for-ai/api/v1/sse/collaboration?token=fake%2Bjwt%2Ftoken'
    )
  })

  it('enabled 为 false 时不建立连接', () => {
    renderHook(() => useCollaborationSSE({ onEvent: vi.fn(), enabled: false }))
    expect(MockEventSource.instances).toHaveLength(0)
  })
})
