import { useCallback, useEffect, useRef, useState } from 'react'
import { message } from 'antd'
import { useCollaborationSSE } from '../../hooks/useCollaborationSSE'
import {
  personalAgentApi,
  type PersonalAgentContext,
  type PersonalAgentDelegation,
  type PersonalAgentMemory,
  type PersonalAgentMessage,
  type PersonalAgentPeer,
  type PersonalAgentProfile,
  type UpdatePersonalAgentInput,
} from '../../api/personalAgent'

/**
 * Personal Agent 页面的数据与动作集合：集中处理加载、刷新与写操作，
 * 组件只负责渲染。
 */
export function usePersonalAgent() {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<PersonalAgentProfile | null>(null)
  const [context, setContext] = useState<PersonalAgentContext | null>(null)
  const [memories, setMemories] = useState<PersonalAgentMemory[]>([])
  const [peers, setPeers] = useState<PersonalAgentPeer[]>([])
  const [incoming, setIncoming] = useState<PersonalAgentDelegation[]>([])
  const [outgoing, setOutgoing] = useState<PersonalAgentDelegation[]>([])
  const [peerSearch, setPeerSearch] = useState('')
  const [messages, setMessages] = useState<PersonalAgentMessage[]>([])
  const [messageDirection, setMessageDirection] = useState<'incoming' | 'outgoing'>('incoming')
  const messageDirectionRef = useRef<'incoming' | 'outgoing'>('incoming')
  const [unreadCount, setUnreadCount] = useState(0)

  const loadProfile = useCallback(async () => {
    const data = await personalAgentApi.getMyAgent()
    setProfile(data)
    return data
  }, [])

  // 召回用的查询词：搜索记忆时同步刷新 context 的 memory_hits，
  // 否则「记忆召回」面板永远是空的（后端只在带 query 时召回）。
  const contextQueryRef = useRef<string | undefined>(undefined)

  const loadContext = useCallback(async (query?: string) => {
    try {
      // undefined = 沿用上次的关键词；空字符串 = 明确清空召回
      const effective = query === undefined
        ? contextQueryRef.current
        : (query.trim() || undefined)
      contextQueryRef.current = effective
      setContext(await personalAgentApi.getContext(effective, 10))
    } catch {
      // 上下文失败不应阻断页面主流程（例如用户尚未加入组织）
      setContext(null)
    }
  }, [])

  const loadMemories = useCallback(async (query?: string) => {
    try {
      const data = await personalAgentApi.listMemories({ query, limit: 50 })
      setMemories(data.items || [])
    } catch {
      setMemories([])
    }
  }, [])

  /** 搜索框回车：同时过滤记忆列表并按同一关键词刷新召回命中。 */
  const searchMemories = useCallback(async (query: string) => {
    await Promise.all([
      loadMemories(query.trim() || undefined),
      loadContext(query),
    ])
  }, [loadContext, loadMemories])

  const loadPeers = useCallback(async (search?: string) => {
    try {
      const data = await personalAgentApi.discover({ search, limit: 50 })
      setPeers(data.items || [])
    } catch {
      setPeers([])
    }
  }, [])

  const loadDelegations = useCallback(async () => {
    try {
      const [inc, out] = await Promise.all([
        personalAgentApi.listDelegations({ direction: 'incoming', per_page: 50 }),
        personalAgentApi.listDelegations({ direction: 'outgoing', per_page: 50 }),
      ])
      setIncoming(inc.items || [])
      setOutgoing(out.items || [])
    } catch {
      setIncoming([])
      setOutgoing([])
    }
  }, [])

  const loadMessages = useCallback(async (direction: 'incoming' | 'outgoing' = 'incoming') => {
    try {
      const data = await personalAgentApi.listMessages({ direction, per_page: 50 })
      setMessages(data.items || [])
      setUnreadCount(data.unread_count || 0)
    } catch {
      setMessages([])
    }
  }, [])

  const refreshAll = useCallback(async () => {
    setLoading(true)
    try {
      await loadProfile()
      await Promise.all([
        loadContext(),
        loadMemories(),
        loadPeers(peerSearch),
        loadDelegations(),
        loadMessages(messageDirection),
      ])
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载 Personal Agent 失败')
    } finally {
      setLoading(false)
    }
  }, [loadContext, loadDelegations, loadMemories, loadMessages, loadPeers,
    loadProfile, messageDirection, peerSearch])

  useEffect(() => {
    void refreshAll()
    // 首次进入加载一次，后续由用户手动刷新
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updateProfile = useCallback(async (data: UpdatePersonalAgentInput) => {
    const updated = await personalAgentApi.updateMyAgent(data)
    setProfile(updated)
    message.success('Personal Agent 已更新')
    return updated
  }, [])

  const addMemory = useCallback(async (data: { title: string; content: string; kind?: string }) => {
    const result = await personalAgentApi.addMemory(data)
    message.success(result.created ? '记忆已保存' : '已存在相同记忆，已复用')
    await Promise.all([loadMemories(), loadContext()])
    return result
  }, [loadContext, loadMemories])

  const forgetMemory = useCallback(async (memoryId: number) => {
    await personalAgentApi.forgetMemory(memoryId)
    message.success('记忆已遗忘')
    await Promise.all([loadMemories(), loadContext()])
  }, [loadContext, loadMemories])

  const editMemory = useCallback(async (
    memoryId: number,
    data: { title?: string; content?: string; kind?: string },
  ) => {
    const result = await personalAgentApi.editMemory(memoryId, data)
    message.success('记忆已更新')
    await Promise.all([loadMemories(), loadContext()])
    return result
  }, [loadContext, loadMemories])

  const sendMessage = useCallback(async (toUserId: number, content: string, taskId?: number) => {
    const result = await personalAgentApi.message({
      to_user_id: toUserId,
      content,
      task_id: taskId,
    })
    message.success('消息已送达对方 Personal Agent')
    return result
  }, [])

  const createDelegation = useCallback(async (toUserId: number, taskId: number, note?: string) => {
    const result = await personalAgentApi.createDelegation({
      to_user_id: toUserId,
      task_id: taskId,
      note,
    })
    message.success('委托已发出，等待对方确认')
    await Promise.all([loadDelegations(), loadContext()])
    return result
  }, [loadContext, loadDelegations])

  const decideDelegation = useCallback(async (
    delegationId: number,
    decision: 'accept' | 'decline',
  ) => {
    await personalAgentApi.decideDelegation(delegationId, decision)
    message.success(decision === 'accept' ? '已接受委托' : '已拒绝委托')
    await Promise.all([loadDelegations(), loadContext()])
  }, [loadContext, loadDelegations])

  const cancelDelegation = useCallback(async (delegationId: number) => {
    await personalAgentApi.cancelDelegation(delegationId)
    message.success('委托已取消')
    await Promise.all([loadDelegations(), loadContext()])
  }, [loadContext, loadDelegations])

  const switchMessageDirection = useCallback(async (direction: 'incoming' | 'outgoing') => {
    messageDirectionRef.current = direction
    setMessageDirection(direction)
    await loadMessages(direction)
  }, [loadMessages])

  const markMessagesRead = useCallback(async (messageIds?: number[], all = false) => {
    const result = await personalAgentApi.readMessages({
      message_ids: messageIds,
      all,
    })
    message.success(`已标记 ${result.updated} 条为已读`)
    await Promise.all([loadMessages(messageDirection), loadContext()])
  }, [loadContext, loadMessages, messageDirection])

  const handlePersonalSseEvent = useCallback((event: { event_type?: string }) => {
    if (!event?.event_type?.startsWith('personal_agent.')) return
    void loadMessages(messageDirectionRef.current)
    void loadContext()
    if (event.event_type.includes('delegation')) {
      void loadDelegations()
    }
  }, [loadContext, loadDelegations, loadMessages])

  useCollaborationSSE({
    enabled: Boolean(profile),
    onEvent: handlePersonalSseEvent,
  })

  const searchPeers = useCallback(async (value: string) => {
    setPeerSearch(value)
    await loadPeers(value)
  }, [loadPeers])

  return {
    loading,
    profile,
    context,
    memories,
    peers,
    incoming,
    outgoing,
    peerSearch,
    messages,
    messageDirection,
    unreadCount,
    refreshAll,
    loadMemories,
    searchMemories,
    searchPeers,
    switchMessageDirection,
    markMessagesRead,
    updateProfile,
    addMemory,
    forgetMemory,
    editMemory,
    sendMessage,
    createDelegation,
    decideDelegation,
    cancelDelegation,
  }
}
