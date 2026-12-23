import { useEffect, useRef } from 'react'

interface SSEEvent {
  event_type: string
  payload: Record<string, unknown>
  pushed_at?: string
  created_at?: string
}

interface UseCollaborationSSEOptions {
  onEvent?: (event: SSEEvent) => void
  enabled?: boolean
}

type SSEListener = (event: SSEEvent) => void

// 同一浏览器页面共享一条 EventSource：首页同时有工作台与仪表盘两个订阅方，
// 共享连接可避免每个订阅方各建一条 SSE，也能避免回调重建触发整条连接重连。
const listeners = new Set<SSEListener>()
let sharedSource: EventSource | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let reconnectDelay = 1000

function buildStreamUrl(): string {
  const baseUrl = (
    import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }
  ).env?.VITE_API_BASE_URL || ''
  const token = localStorage.getItem('auth_token') || localStorage.getItem('access_token') || ''
  return `${baseUrl}/todo-for-ai/api/v1/sse/collaboration?token=${encodeURIComponent(token)}`
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function scheduleReconnect() {
  if (reconnectTimer || listeners.size === 0) return
  const delay = Math.min(reconnectDelay, 30000)
  reconnectDelay = Math.min(reconnectDelay * 2, 30000)
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connectShared()
  }, delay)
}

function connectShared() {
  if (sharedSource || listeners.size === 0) return
  // 运行环境不支持 EventSource 时静默跳过（其余实时通道仍可用）
  if (typeof EventSource === 'undefined') return

  clearReconnectTimer()
  const es = new EventSource(buildStreamUrl())
  sharedSource = es

  es.onmessage = (e: MessageEvent) => {
    reconnectDelay = 1000 // reset backoff on success
    let data: SSEEvent
    try {
      data = JSON.parse(e.data) as SSEEvent
    } catch {
      return // ignore malformed frames
    }
    for (const listener of Array.from(listeners)) {
      try {
        listener(data)
      } catch {
        // 单个订阅方异常不能影响同页其他订阅方
      }
    }
  }

  es.onerror = () => {
    es.close()
    if (sharedSource !== es) return
    sharedSource = null
    if (listeners.size > 0) {
      scheduleReconnect()
    }
  }
}

function subscribe(listener: SSEListener): () => void {
  listeners.add(listener)
  connectShared()
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    clearReconnectTimer()
    reconnectDelay = 1000
    const source = sharedSource
    sharedSource = null
    source?.close()
  }
}

/**
 * Hook: subscribe to the server-sent collaboration event stream.
 *
 * 同页多个订阅方共享一条 EventSource 连接；回调通过 ref 读取，渲染重建回调不会重连。
 * Automatically reconnects on error with exponential backoff (1s → 30s).
 * Skips when ``enabled`` is false or the user is not authenticated.
 */
export function useCollaborationSSE(options: UseCollaborationSSEOptions = {}) {
  const { onEvent, enabled = true } = options
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  const listenerRef = useRef<SSEListener | null>(null)
  if (!listenerRef.current) {
    listenerRef.current = (event) => {
      onEventRef.current?.(event)
    }
  }

  useEffect(() => {
    if (!enabled) return
    return subscribe(listenerRef.current as SSEListener)
  }, [enabled])
}
