import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Avatar,
  Button,
  Checkbox,
  Empty,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import {
  inboxApi,
  makeInboxKey,
  makeInboxThreadKey,
  type InboxActorSummary,
  type InboxActorType,
  type InboxConversationItem,
  type InboxMessage,
  type InboxPeerItem,
  type InboxSendMessagePayload,
} from '../api/inbox'
import { useCollaborationSSE } from '../hooks/useCollaborationSSE'
import { wsService } from '../services/websocketService'
import { useAuthStore } from '../stores/useAuthStore'
import { getErrorMessage } from '../utils/errorUtils'
import { TermText, Tips } from '../components/common'
import { InboxComposer } from './inbox/InboxComposer'
import { InboxConversationList } from './inbox/InboxConversationList'
import { InboxMessageList } from './inbox/InboxMessageList'
import { InboxPeerModal } from './inbox/InboxPeerModal'
import { PeerTag } from './inbox/PeerTag'
import {
  avatarText,
  isAgentPeer,
  makeClientMessageId,
  sortMessagesAsc,
  type ActivePeer,
} from './inbox/types'
import './Inbox.css'

const { Title, Text } = Typography

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object'
    ? value as Record<string, unknown>
    : null
}

const Inbox = () => {
  const me = useAuthStore((state) => state.user)
  const [searchParams] = useSearchParams()

  const [conversations, setConversations] = useState<InboxConversationItem[]>([])
  const [messages, setMessages] = useState<InboxMessage[]>([])
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null)
  const [activePeer, setActivePeer] = useState<ActivePeer | null>(null)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [includeArchived, setIncludeArchived] = useState(false)

  const [loadingConversations, setLoadingConversations] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [content, setContent] = useState('')
  const [taskIdInput, setTaskIdInput] = useState('')
  const [focusMessageId, setFocusMessageId] = useState<number | null>(null)

  const [peerModalOpen, setPeerModalOpen] = useState(false)
  const [peers, setPeers] = useState<InboxPeerItem[]>([])
  const [peerSearch, setPeerSearch] = useState('')
  const [peerTypeFilter, setPeerTypeFilter] = useState<'all' | 'user' | 'agent'>('all')
  const [peerLoading, setPeerLoading] = useState(false)

  const selectedRef = useRef<string | null>(null)
  const includeArchivedRef = useRef(false)
  const urlAppliedRef = useRef(false)
  const urlSelectedRef = useRef(false)
  const hasUrlSelectionRef = useRef(false)
  hasUrlSelectionRef.current = Boolean(
    searchParams.get('thread') || searchParams.get('peer_id'),
  )
  const autoSelectedRef = useRef(false)
  const messagesReqRef = useRef(0)
  const messagesThreadRef = useRef<string | null>(null)

  const myKey = me?.id ? makeInboxKey('user', me.id) : null

  const refreshConversations = useCallback(async () => {
    try {
      const res = await inboxApi.listConversations({
        includeArchived: includeArchivedRef.current,
      })
      const items = res?.items || []
      setConversations(items)
      setUnreadTotal(res?.unread_count || 0)
      setLoadError(null)
      if (
        !autoSelectedRef.current
        && !selectedRef.current
        && !urlSelectedRef.current
        && !hasUrlSelectionRef.current
        && items.length > 0
      ) {
        autoSelectedRef.current = true
        const first = items[0]
        selectedRef.current = first.thread_key
        setActivePeer(first.peer)
        setSelectedThreadKey(first.thread_key)
      }
    } catch (error) {
      setLoadError(getErrorMessage(error, '加载会话失败'))
    } finally {
      setLoadingConversations(false)
    }
  }, [])

  const loadMessages = useCallback(async (threadKey: string) => {
    const reqId = ++messagesReqRef.current
    setLoadingMessages(true)
    try {
      const res = await inboxApi.listMessages({
        threadKey,
        perPage: 100,
        includeArchived: includeArchivedRef.current,
      })
      if (reqId !== messagesReqRef.current) return
      const sorted = sortMessagesAsc(res?.items || [])
      messagesThreadRef.current = threadKey
      setMessages(sorted)
      setLoadError(null)
      const hasUnreadIncoming = sorted.some(
        (m) => m.direction === 'incoming' && !m.is_read,
      )
      if (hasUnreadIncoming) {
        try {
          const bulk = await inboxApi.markMessagesRead({ thread_key: threadKey })
          if (reqId !== messagesReqRef.current) return
          if (typeof bulk?.unread_count === 'number') {
            setUnreadTotal(bulk.unread_count)
          }
          setMessages((prev) => prev.map((m) => (
            m.direction === 'incoming' && !m.is_read
              ? { ...m, is_read: true, unread: false }
              : m
          )))
          void refreshConversations()
        } catch (error) {
          console.error('Failed to mark thread messages as read:', error)
        }
      }
    } catch (error) {
      if (reqId !== messagesReqRef.current) return
      setLoadError(getErrorMessage(error, '加载消息失败'))
    } finally {
      if (reqId === messagesReqRef.current) {
        setLoadingMessages(false)
      }
    }
  }, [refreshConversations])

  const refreshAll = useCallback(() => {
    void refreshConversations()
    if (selectedRef.current) {
      void loadMessages(selectedRef.current)
    }
  }, [refreshConversations, loadMessages])

  // 初始加载会话
  useEffect(() => {
    void refreshConversations()
  }, [refreshConversations])

  // 解析 URL 定位参数（通知中心 link_url 跳转）
  useEffect(() => {
    if (urlAppliedRef.current || !me?.id) return
    urlAppliedRef.current = true
    const threadParam = searchParams.get('thread')
    const peerType = searchParams.get('peer_type')
    const peerIdRaw = searchParams.get('peer_id')
    const messageParam = searchParams.get('message')

    if (messageParam && /^\d+$/.test(messageParam)) {
      setFocusMessageId(Number(messageParam))
    }

    if (peerType === 'user' || peerType === 'agent') {
      const peerId = Number(peerIdRaw)
      if (Number.isInteger(peerId) && peerId > 0) {
        const peerKey = makeInboxKey(peerType, peerId)
        const threadKey = threadParam || makeInboxThreadKey(
          makeInboxKey('user', me.id), peerKey,
        )
        urlSelectedRef.current = true
        selectedRef.current = threadKey
        setActivePeer({
          actor_type: peerType,
          type: peerType,
          id: peerId,
          key: peerKey,
          name: `#${peerId}`,
          display_name: `#${peerId}`,
        })
        setSelectedThreadKey(threadKey)
        return
      }
    }
    if (threadParam) {
      urlSelectedRef.current = true
      selectedRef.current = threadParam
      setSelectedThreadKey(threadParam)
    }
  }, [me?.id, searchParams])

  // 选中会话后加载消息
  useEffect(() => {
    selectedRef.current = selectedThreadKey
    if (selectedThreadKey) {
      void loadMessages(selectedThreadKey)
    } else {
      messagesReqRef.current += 1
      messagesThreadRef.current = null
      setMessages([])
    }
  }, [selectedThreadKey, loadMessages])

  // 用会话列表中的完整对端信息补全 activePeer
  useEffect(() => {
    if (!selectedThreadKey) return
    const conv = conversations.find((c) => c.thread_key === selectedThreadKey)
    if (!conv?.peer) return
    setActivePeer((prev) => {
      if (
        prev
        && prev.key === conv.peer.key
        && prev.display_name === conv.peer.display_name
        && prev.avatar_url === conv.peer.avatar_url
      ) {
        return prev
      }
      return { ...conv.peer, actor_type: conv.peer.type }
    })
  }, [selectedThreadKey, conversations])

  // 从消息中推断/补全对端信息（URL 只带 peer_id 时先用消息里的主体摘要补全名称）
  useEffect(() => {
    if (!selectedThreadKey || !myKey || messages.length === 0) return
    const last = messages[messages.length - 1]
    // 切换会话时旧消息可能尚未被新请求替换，不能拿旧对端覆盖新收件人
    if (last.thread_key !== selectedThreadKey) return
    const peerSide: InboxActorSummary = last.sender_key === myKey
      ? last.recipient
      : last.sender
    if (!peerSide?.key) return
    if (
      activePeer
      && activePeer.key === peerSide.key
      && activePeer.display_name !== `#${activePeer.id}`
    ) {
      return
    }
    setActivePeer({
      ...peerSide,
      actor_type: peerSide.type,
      subtitle: activePeer?.subtitle
        || (peerSide.type === 'agent' ? 'Agent' : '真实用户'),
    })
  }, [activePeer, selectedThreadKey, myKey, messages])

  // 实时推送：WebSocket + SSE + 窗口聚焦
  useEffect(() => {
    const offInbox = wsService.on('inbox.message', () => {
      refreshAll()
    })
    const offNotification = wsService.on('notification', (data: unknown) => {
      const top = asRecord(data)
      const nested = asRecord(top?.data)
      const payload = nested || top
      if (!payload) return
      if (
        payload.category === 'message'
        || payload.event_type === 'inbox.message'
        || payload.resource_type === 'inbox_message'
      ) {
        refreshAll()
      }
    })
    const onFocus = () => {
      void refreshConversations()
    }
    window.addEventListener('focus', onFocus)
    return () => {
      offInbox()
      offNotification()
      window.removeEventListener('focus', onFocus)
    }
  }, [refreshAll, refreshConversations])

  const handleSseEvent = useCallback((event: { event_type: string }) => {
    if (event?.event_type === 'inbox.message') {
      refreshAll()
    }
  }, [refreshAll])

  const sseEnabled = Boolean(me?.id)
  useCollaborationSSE({ enabled: sseEnabled, onEvent: handleSseEvent })

  const handleSelectConversation = (conv: InboxConversationItem) => {
    setFocusMessageId(null)
    setActivePeer(conv.peer)
    if (selectedRef.current === conv.thread_key) {
      void loadMessages(conv.thread_key)
      return
    }
    selectedRef.current = conv.thread_key
    setSelectedThreadKey(conv.thread_key)
  }

  const loadPeers = async (
    query: string,
    type: 'all' | 'user' | 'agent',
  ) => {
    setPeerLoading(true)
    try {
      const res = await inboxApi.listPeers({
        type: type === 'all' ? undefined : type,
        q: query.trim() || undefined,
        limit: 50,
      })
      setPeers(res?.items || [])
    } catch (error) {
      message.error(getErrorMessage(error, '加载可通信对象失败'))
      setPeers([])
    } finally {
      setPeerLoading(false)
    }
  }

  const openPeerModal = () => {
    setPeerModalOpen(true)
    setPeerSearch('')
    setPeerTypeFilter('all')
    void loadPeers('', 'all')
  }

  const handleChoosePeer = (peer: InboxPeerItem) => {
    if (!me?.id) {
      message.error('请先登录后再发起会话')
      return
    }
    const nextThread = makeInboxThreadKey(
      makeInboxKey('user', me.id), peer.key,
    )
    const same = selectedRef.current === nextThread
    selectedRef.current = nextThread
    setActivePeer(peer)
    setSelectedThreadKey(nextThread)
    setFocusMessageId(null)
    setPeerModalOpen(false)
    if (same) {
      void loadMessages(nextThread)
    }
  }

  const handleSend = async () => {
    const trimmed = content.trim()
    if (!trimmed) return
    if (!activePeer) {
      message.error('请先选择收件人')
      return
    }
    const peerType = (activePeer.type
      || activePeer.actor_type
      || (activePeer.key?.startsWith('a:') ? 'agent' : 'user')) as InboxActorType
    const peerId = activePeer.id || Number(String(activePeer.key || '').split(':')[1])
    if (!Number.isInteger(peerId) || peerId <= 0) {
      message.error('收件人无效')
      return
    }
    const payload: InboxSendMessagePayload = {
      content: trimmed,
      client_message_id: makeClientMessageId(),
    }
    if (peerType === 'agent') {
      payload.to_agent_id = peerId
    } else {
      payload.to_user_id = peerId
    }
    const parsedTaskId = Number(taskIdInput.trim())
    if (
      taskIdInput.trim()
      && Number.isInteger(parsedTaskId)
      && parsedTaskId > 0
    ) {
      payload.task_id = parsedTaskId
    }

    setSending(true)
    try {
      await inboxApi.sendMessage(payload)
      setContent('')
      setTaskIdInput('')
      const threadKey = selectedRef.current || (
        myKey ? makeInboxThreadKey(myKey, activePeer.key) : null
      )
      if (threadKey) {
        selectedRef.current = threadKey
        if (!selectedThreadKey) setSelectedThreadKey(threadKey)
        await loadMessages(threadKey)
      }
      await refreshConversations()
      message.success('已发送')
    } catch (error) {
      message.error(getErrorMessage(error, '发送失败'))
    } finally {
      setSending(false)
    }
  }

  const handleToggleRead = async (item: InboxMessage) => {
    try {
      await inboxApi.markMessageRead(item.id, !item.is_read)
      if (selectedRef.current) await loadMessages(selectedRef.current)
      await refreshConversations()
    } catch (error) {
      message.error(getErrorMessage(error, '更新已读状态失败'))
    }
  }

  const handleToggleArchive = async (item: InboxMessage) => {
    try {
      await inboxApi.archiveMessage(item.id, !item.is_archived)
      message.success(item.is_archived ? '已恢复消息' : '已归档消息')
      if (selectedRef.current) await loadMessages(selectedRef.current)
      await refreshConversations()
    } catch (error) {
      message.error(getErrorMessage(error, '归档操作失败'))
    }
  }

  const handleMarkAllRead = async () => {
    setActionLoading(true)
    try {
      await inboxApi.markMessagesRead({ all: true })
      message.success('已全部标记为已读')
      if (selectedRef.current) await loadMessages(selectedRef.current)
      await refreshConversations()
    } catch (error) {
      message.error(getErrorMessage(error, '批量已读失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleArchiveRead = async () => {
    setActionLoading(true)
    try {
      const res = await inboxApi.archiveRead()
      message.success(`已归档 ${res?.archived ?? 0} 条已读消息`)
      if (selectedRef.current) await loadMessages(selectedRef.current)
      await refreshConversations()
    } catch (error) {
      message.error(getErrorMessage(error, '归档已读失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleToggleIncludeArchived = (checked: boolean) => {
    includeArchivedRef.current = checked
    setIncludeArchived(checked)
    void refreshConversations()
    if (selectedRef.current) {
      void loadMessages(selectedRef.current)
    }
  }

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.thread_key === selectedThreadKey) || null,
    [conversations, selectedThreadKey],
  )

  const headerPeer: ActivePeer | null = activePeer || (
    selectedConversation
      ? { ...selectedConversation.peer, actor_type: selectedConversation.peer.type }
      : null
  )
  const myDisplayName = me?.nickname || me?.username || me?.full_name || '我'

  return (
    <div className="inbox-page" data-testid="inbox-page">
      <div className="inbox-header">
        <div>
          <Space align="center" size={10} wrap>
            <Title level={3} style={{ margin: 0 }}>
              站内信
            </Title>
            <Tag color="blue" style={{ marginInlineEnd: 0 }}>
              统一消息
            </Tag>
            {unreadTotal > 0 && (
              <Tag color="orange" style={{ marginInlineEnd: 0 }} data-testid="inbox-unread-total">
                未读 {unreadTotal}
              </Tag>
            )}
          </Space>
          <div className="inbox-subtitle">
            <TermText text="真实用户之间、用户与 Agent、Agent 与 Agent 双向通信" />
          </div>
        </div>
        <Space wrap size={8}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openPeerModal}
            data-testid="inbox-new-conversation"
          >
            新建会话
          </Button>
          <Button
            onClick={() => void handleMarkAllRead()}
            disabled={unreadTotal === 0}
            loading={actionLoading}
          >
            全部已读
          </Button>
          <Button
            onClick={() => void handleArchiveRead()}
            loading={actionLoading}
          >
            归档已读
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={refreshAll}
          >
            刷新
          </Button>
        </Space>
      </div>

      <div className="inbox-toolbar">
        <Checkbox
          checked={includeArchived}
          onChange={(e) => handleToggleIncludeArchived(e.target.checked)}
        >
          显示已归档
        </Checkbox>
        <Text type="secondary">
          共 {conversations.length} 个会话
        </Text>
      </div>

      {loadError && (
        <Alert
          type="error"
          showIcon
          message={loadError}
          action={(
            <Button size="small" onClick={refreshAll}>
              重试
            </Button>
          )}
          style={{ marginBottom: 12 }}
          data-testid="inbox-error"
        />
      )}

      <div className="inbox-layout">
        <InboxConversationList
          conversations={conversations}
          loading={loadingConversations}
          selectedThreadKey={selectedThreadKey}
          onSelect={handleSelectConversation}
        />

        <section className="inbox-thread">
          {headerPeer || selectedThreadKey ? (
            <>
              <div className="inbox-thread-header">
                <Space size={10} align="center">
                  <Avatar size={36} src={headerPeer?.avatar_url || undefined}>
                    {avatarText(headerPeer?.display_name)}
                  </Avatar>
                  <div>
                    <Space size={6} wrap>
                      <Text strong style={{ fontSize: 15 }}>
                        <TermText text={headerPeer?.display_name || '会话'} only={['agent']} />
                      </Text>
                      {headerPeer && <PeerTag peer={headerPeer} />}
                    </Space>
                    <div className="inbox-peer-subtitle">
                      {headerPeer?.subtitle
                        || (headerPeer ? (isAgentPeer(headerPeer) ? <Tips label="Agent" term="agent" size="small" /> : '真实用户') : selectedThreadKey)}
                    </div>
                  </div>
                </Space>
                {loadingMessages && <Spin size="small" />}
              </div>

              <InboxMessageList
                messages={messagesThreadRef.current === selectedThreadKey ? messages : []}
                loading={loadingMessages}
                focusMessageId={focusMessageId}
                myDisplayName={myDisplayName}
                myAvatarUrl={me?.avatar_url}
                onToggleRead={(item) => void handleToggleRead(item)}
                onToggleArchive={(item) => void handleToggleArchive(item)}
              />

              <InboxComposer
                activePeer={activePeer}
                content={content}
                taskIdInput={taskIdInput}
                sending={sending}
                onChangeContent={setContent}
                onChangeTaskId={setTaskIdInput}
                onSend={() => void handleSend()}
              />
            </>
          ) : (
            <div className="inbox-empty">
              <Empty description="选择左侧会话或新建会话开始聊天" />
            </div>
          )}
        </section>
      </div>

      <InboxPeerModal
        open={peerModalOpen}
        peers={peers}
        loading={peerLoading}
        search={peerSearch}
        typeFilter={peerTypeFilter}
        onSearchChange={setPeerSearch}
        onTypeChange={(value) => {
          setPeerTypeFilter(value)
          void loadPeers(peerSearch, value)
        }}
        onSearch={() => void loadPeers(peerSearch, peerTypeFilter)}
        onChoose={handleChoosePeer}
        onCancel={() => setPeerModalOpen(false)}
      />
    </div>
  )
}

export default Inbox
