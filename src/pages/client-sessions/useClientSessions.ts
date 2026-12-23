import { useCallback, useEffect, useRef, useState } from 'react'
import { message } from 'antd'
import {
  clientSessionsApi,
  type BudgetUpdatePayload,
  type ClientSession,
  type ClientSessionCommand,
  type ClientSessionEvent,
} from '../../api/clientSessions'

const LIST_POLL_MS = 3000
const DETAIL_POLL_MS = 2000
const MAX_EVENTS = 300

interface Options {
  initialKey?: string
  onKeyChange?: (key: string) => void
}

function errText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/**
 * 会话看板数据域：列表轮询、选中会话的详情/事件流/指令历史轮询，
 * 以及平台侧接管动作（消息、中断、停止、恢复、接管、交还、追加预算）。
 */
export function useClientSessions({ initialKey = '', onKeyChange }: Options = {}) {
  const [sessions, setSessions] = useState<ClientSession[]>([])
  const [summary, setSummary] = useState<Record<string, number>>({})
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [selectedKey, setSelectedKey] = useState(initialKey)
  const [detail, setDetail] = useState<ClientSession | null>(null)
  const [events, setEvents] = useState<ClientSessionEvent[]>([])
  const [commands, setCommands] = useState<ClientSessionCommand[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const selectedKeyRef = useRef(selectedKey)
  const onKeyChangeRef = useRef(onKeyChange)
  onKeyChangeRef.current = onKeyChange
  const lastEventIdRef = useRef(0)
  const listBusyRef = useRef(false)
  const detailBusyRef = useRef(false)
  const hasSelectedOnceRef = useRef(false)

  useEffect(() => {
    selectedKeyRef.current = selectedKey
  }, [selectedKey])

  const selectSession = useCallback(
    (key: string) => {
      if (key === selectedKeyRef.current) return
      selectedKeyRef.current = key
      hasSelectedOnceRef.current = false
      lastEventIdRef.current = 0
      setSelectedKey(key)
      setDetail(null)
      setEvents([])
      setCommands([])
      setDetailError('')
      onKeyChangeRef.current?.(key)
    },
    []
  )

  const loadList = useCallback(
    async (silent = false) => {
      if (listBusyRef.current) return
      listBusyRef.current = true
      if (!silent) setListLoading(true)
      try {
        const res = await clientSessionsApi.list({ limit: 100 })
        const items = res?.items || []
        setSessions(items)
        setSummary(res?.summary || {})
        setListError('')
        if (!selectedKeyRef.current && items.length > 0) {
          selectSession(items[0].session_key)
        }
      } catch (err) {
        setListError(errText(err, '加载会话列表失败'))
      } finally {
        listBusyRef.current = false
        setListLoading(false)
      }
    },
    [selectSession]
  )

  const loadDetail = useCallback(async (key: string, silent = false) => {
    if (!key || detailBusyRef.current) return
    detailBusyRef.current = true
    if (!silent) setDetailLoading(true)
    try {
      const [session, evRes, cmdRes] = await Promise.all([
        clientSessionsApi.get(key, 50),
        clientSessionsApi.listEvents(key, lastEventIdRef.current, 200),
        clientSessionsApi.listCommands(key, 50),
      ])
      if (selectedKeyRef.current !== key) return
      setDetail(session)
      const fresh = evRes?.items || []
      if (fresh.length > 0) {
        lastEventIdRef.current = Math.max(lastEventIdRef.current, evRes?.last_id || 0)
        setEvents((prev) => {
          const seen = new Set(prev.map((e) => e.id))
          const merged = [...prev, ...fresh.filter((e) => !seen.has(e.id))]
          return merged.length > MAX_EVENTS ? merged.slice(-MAX_EVENTS) : merged
        })
      }
      setCommands(cmdRes?.items || [])
      setDetailError('')
      hasSelectedOnceRef.current = true
    } catch (err) {
      if (selectedKeyRef.current === key) {
        setDetailError(errText(err, '加载会话详情失败'))
      }
    } finally {
      detailBusyRef.current = false
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    loadList()
    const timer = window.setInterval(() => loadList(true), LIST_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadList])

  useEffect(() => {
    if (!selectedKey) return
    // 未拉过首屏时用非静默加载，之后静默轮询
    loadDetail(selectedKey, hasSelectedOnceRef.current)
    const timer = window.setInterval(() => loadDetail(selectedKey, true), DETAIL_POLL_MS)
    return () => window.clearInterval(timer)
  }, [selectedKey, loadDetail])

  const refresh = useCallback(async () => {
    await loadList(true)
    if (selectedKeyRef.current) await loadDetail(selectedKeyRef.current, true)
  }, [loadList, loadDetail])

  const runAction = useCallback(
    async (name: string, fn: (key: string) => Promise<unknown>, successText: string) => {
      const key = selectedKeyRef.current
      if (!key) return false
      setActionLoading(name)
      try {
        await fn(key)
        message.success(successText)
        await refresh()
        return true
      } catch (err) {
        message.error(errText(err, '指令下发失败'))
        return false
      } finally {
        setActionLoading(null)
      }
    },
    [refresh]
  )

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = String(text || '').trim()
      if (!trimmed) {
        message.warning('请输入要发送给 Claude 的内容')
        return Promise.resolve(false)
      }
      return runAction(
        'message',
        (key) => clientSessionsApi.sendMessage(key, trimmed),
        '消息已发送，等待本地会话响应'
      )
    },
    [runAction]
  )

  const interrupt = useCallback(
    () => runAction('interrupt', (key) => clientSessionsApi.interrupt(key), '已下发中断指令'),
    [runAction]
  )

  const stop = useCallback(
    () => runAction('stop', (key) => clientSessionsApi.stop(key), '已下发停止指令'),
    [runAction]
  )

  const resume = useCallback(
    () => runAction('resume', (key) => clientSessionsApi.resume(key), '已下发恢复续跑指令'),
    [runAction]
  )

  const takeover = useCallback(
    (interrupt = false) =>
      runAction(
        'takeover',
        (key) => clientSessionsApi.takeover(key, '平台手动接管：切换为人工控制', interrupt),
        interrupt ? '已下发人类接管指令并中断当前轮次' : '已下发人类接管指令，自动续跑已暂停'
      ),
    [runAction]
  )

  const handback = useCallback(
    () =>
      runAction(
        'handback',
        (key) => clientSessionsApi.handback(key, '平台交还自动模式'),
        '已下发交还自动模式指令'
      ),
    [runAction]
  )

  const updateBudget = useCallback(
    (payload: BudgetUpdatePayload) =>
      runAction('budget', (key) => clientSessionsApi.updateBudget(key, payload), '预算已更新'),
    [runAction]
  )

  return {
    sessions,
    summary,
    listLoading,
    listError,
    selectedKey,
    selectSession,
    detail,
    events,
    commands,
    detailLoading,
    detailError,
    actionLoading,
    refresh,
    sendMessage,
    interrupt,
    stop,
    resume,
    takeover,
    handback,
    updateBudget,
  }
}
