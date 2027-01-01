import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  List,
  Select,
  Space,
  Tag,
  Typography,
  Empty,
  Spin,
  Tooltip,
  message as antdMessage,
} from 'antd'
import {
  ArrowUpOutlined,
  BulbOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  FileTextOutlined,
  MessageOutlined,
  PlusOutlined,
  RobotOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import {
  personalAgentApi,
  type PersonalAgentChatMessage,
  type PersonalAgentChatStatus,
  type PersonalAgentConversation,
} from '../api/personalAgent'
import {
  AttachmentTags,
  MessageBubble,
  type ChatAttachment,
} from './personal-agent/MessageBubble'
import PushStatusBar from './personal-agent/PushStatusBar'
import { tasksApi } from '../api/tasks'
import { TermText } from '../components/common'

const { Text } = Typography

/** 本页强调色：主题主色是绿色，聊天气泡用蓝色更符合「助手」语义。 */
/**
 * 主行动色：聊天页「发送」按钮的实底与图标色。
 * #1677ff 上白字只有 4.10:1（低于 WCAG AA 4.5），压深到 #0f62d6 后白字 5.62:1；
 * 用深青蓝与皮肤「信息/链接」蓝同族，不引入新色相。
 */
const ACCENT = '#0f62d6'

/** 空态快捷语：点一下填进输入框，省去「不知道能问什么」。 */
const SUGGESTIONS = [
  '我现在最该做什么？',
  '帮我把本周周报框架列出来',
  '十分钟后提醒我检查发布状态',
  '把到期的任务列出来',
]

const KIND_LABEL: Record<string, { label: string; color: string }> = {
  chat: { label: '对话', color: 'blue' },
  task: { label: '任务', color: 'cyan' },
  digest: { label: '提醒', color: 'orange' },
}

function relativeTime(value?: string | null): string {
  if (!value) return ''
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return ''
  const diff = Date.now() - ts
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return new Date(value).toLocaleDateString()
}

/**
 * Personal Agent 聊天页：和「你自己的助手」对话。
 *
 * 左侧是会话线程（普通对话 / 按任务 / 每日提醒），右侧是消息流。
 * 助手动过的手（工具调用）以折叠标签展示，不藏在模型黑箱里。
 */
export default function PersonalAgentChatPage() {
  const navigate = useNavigate()
  const { conversationId } = useParams<{ conversationId?: string }>()
  const activeId = conversationId ? Number(conversationId) : undefined

  const [conversations, setConversations] = useState<PersonalAgentConversation[]>([])
  const [messages, setMessages] = useState<PersonalAgentChatMessage[]>([])
  const [status, setStatus] = useState<PersonalAgentChatStatus | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingThread, setLoadingThread] = useState(false)
  // 引用（附件）：从「我的任务」里挑一条带进来，助手就能围绕它回答
  const [pickedTaskId, setPickedTaskId] = useState<number | null>(null)
  const [taskOptions, setTaskOptions] = useState<Array<{ id: number; title: string; status: string }>>([])
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  // 置读后给状态条一个「该重读了」的信号（它自己管自己的数据，不共享 state）
  const [pushRefreshTick, setPushRefreshTick] = useState(0)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const loadConversations = useCallback(async () => {
    try {
      const data = await personalAgentApi.listConversations({ per_page: 50 })
      setConversations(data.items || [])
      return data.items || []
    } catch {
      setConversations([])
      return []
    }
  }, [])

  const loadMessages = useCallback(async (id: number) => {
    setLoadingThread(true)
    try {
      const data = await personalAgentApi.listChatMessages(id, { limit: 100 })
      setMessages(data.items || [])
    } catch {
      setMessages([])
    } finally {
      setLoadingThread(false)
    }
  }, [])

  useEffect(() => {
    void personalAgentApi.chatStatus().then(setStatus).catch(() => setStatus(null))
  }, [])

  // 引用候选：用户自己的未完成任务（按截止日期靠前的优先，取前 30 条）
  useEffect(() => {
    let alive = true
    void tasksApi
      .getTasks({ per_page: 30, sort_by: 'due_date', sort_order: 'asc' })
      .then((resp) => {
        if (!alive) return
        const rows = (resp.data || []) as Array<{ id: number; title: string; status: string }>
        setTaskOptions(
          rows
            .filter((t) => !['done', 'cancelled', 'DONE', 'CANCELLED'].includes(String(t.status)))
            .map((t) => ({ id: t.id, title: t.title, status: String(t.status) })),
        )
      })
      .catch(() => {
        if (alive) setTaskOptions([])
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  const markRead = useCallback(async (id: number) => {
    try {
      await personalAgentApi.markConversationRead(id)
      await loadConversations()
      // 置读后状态条里的未读计数也该归零，否则要等下一次手动刷新
      setPushRefreshTick((n) => n + 1)
    } catch {
      // 置读失败不阻塞阅读：下次打开或刷新再补
    }
  }, [loadConversations])

  // 发言成功后也要置读，但不要再拉一次会话列表（调用方随后会自己拉）
  const markReadSilently = useCallback(async (id: number) => {
    try {
      await personalAgentApi.markConversationRead(id)
      setPushRefreshTick((n) => n + 1)
    } catch {
      // 同上：失败不阻塞
    }
  }, [])

  useEffect(() => {
    if (activeId) void loadMessages(activeId)
  }, [activeId, loadMessages])

  // 打开会话即置读（同页点击与刷新/直链走同一条路径），清掉未读角标。
  // 水位在服务端，重复调用是幂等取 max，不会把已读推回更早的位置。
  useEffect(() => {
    if (!activeId) return
    void markRead(activeId)
  }, [activeId, markRead])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, sending])

  const openConversation = useCallback(
    (id: number) => {
      navigate(`/todo-for-ai/pages/personal-agent/chat/${id}`)
    },
    [navigate]
  )

  const send = useCallback(async () => {
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    setDraft('')
    const outgoing = attachments
    setAttachments([])
    setPickedTaskId(null)
    const tempId = -Date.now()
    const optimistic: PersonalAgentChatMessage = {
      id: tempId,
      role: 'user',
      content: text,
      status: 'done',
      tool_calls: [],
      metadata: outgoing.length ? { attachments: outgoing } : {},
    }
    // 助手流式占位：整段结束后用落库消息替换（id 变成真实 id）
    const streamId = tempId - 1
    const streaming: PersonalAgentChatMessage = {
      id: streamId,
      role: 'assistant',
      content: '',
      status: 'pending',
      tool_calls: [],
      metadata: {},
      reasoning: '',
    }
    setMessages((prev) => [...prev, optimistic, streaming])
    const patchStream = (fn: (m: PersonalAgentChatMessage) => PersonalAgentChatMessage) =>
      setMessages((prev) => prev.map((m) => (m.id === streamId ? fn(m) : m)))
    try {
      await personalAgentApi.chatStream(
        { text, conversation_id: activeId, ...(outgoing.length ? { attachments: outgoing } : {}) },
        {
          onDelta: (chunk) => patchStream((m) => ({ ...m, content: m.content + chunk })),
          onReasoning: (chunk) =>
            patchStream((m) => ({ ...m, reasoning: (m.reasoning || '') + chunk })),
          onToolStart: (call) => patchStream((m) => ({
            ...m,
            tool_calls: [...m.tool_calls, { ...call, status: 'pending' }],
          })),
          onToolResult: (call) => patchStream((m) => ({
            ...m,
            // 按 call_id 优先；流式工具调用在网关侧有时不带 id，退回按名字匹配「最后一个同名未完成项」
            tool_calls: m.tool_calls.map((t) => {
              const sameId = t.call_id && call.call_id && t.call_id === call.call_id
              const sameName = !call.call_id && t.name === call.name && t.status === 'pending'
              return sameId || sameName ? { ...t, ...call } : t
            }),
          })),
          onMessage: (final) => patchStream((m) => ({
            ...m, ...final,
            // 服务端回的是最终消息；保留已流出的正文以免极短回复闪一下
            content: final.content || m.content,
          })),
          onError: (msg) => {
            patchStream((m) => ({
              ...m,
              status: 'failed',
              content: m.content || `这次没能拿到回复：${msg}`,
              metadata: { ...(m.metadata || {}), error: msg },
            }))
          },
        },
      )
      // 刚聊完的会话里已经全是自己看过的内容：先置读再拉列表，别让角标把
      // 刚刚自己看到的助手回复算成「未读」（否则会话列表会一直挂着红点）。
      // 首轮发言走的是新建会话 + 切过去，由置读 effect 接管，这里不重复。
      if (activeId) await markReadSilently(activeId)
      const list = await loadConversations()
      if (!activeId) {
        // 首轮发言会在服务端新建会话：取最新的那条并切过去（随后重新拉消息）
        const latest = list[0]
        if (latest) {
          openConversation(latest.id)
          return
        }
      }
      // 用服务端消息（真实 id）覆盖占位，保证刷新/分页一致
      setMessages((prev) => prev.filter((m) => m.id !== tempId && m.id !== streamId))
      await loadMessages(activeId)
    } catch (error) {
      setMessages((prev) => prev.filter((m) => m.id !== streamId))
      antdMessage.error(error instanceof Error ? error.message : '发送失败')
    } finally {
      setSending(false)
    }
  }, [activeId, draft, loadConversations, loadMessages, markReadSilently, openConversation, sending])

  const newConversation = useCallback(async () => {
    try {
      const conv = await personalAgentApi.createConversation({ kind: 'chat' })
      await loadConversations()
      openConversation(conv.id)
    } catch (error) {
      antdMessage.error(error instanceof Error ? error.message : '新建会话失败')
    }
  }, [loadConversations, openConversation])

  const removeConversation = useCallback(
    async (id: number, event: React.MouseEvent) => {
      event.stopPropagation()
      try {
        await personalAgentApi.deleteConversation(id)
        if (activeId === id) navigate('/todo-for-ai/pages/personal-agent/chat')
        await loadConversations()
      } catch (error) {
        antdMessage.error(error instanceof Error ? error.message : '删除失败')
      }
    },
    [activeId, loadConversations, navigate]
  )

  const pushDigest = useCallback(async () => {
    try {
      const result = await personalAgentApi.digest(false)
      if (!result.pushed) {
        antdMessage.info('暂时没有新的收件箱要点')
        return
      }
      await loadConversations()
      if (result.conversation?.id) {
        openConversation(result.conversation.id)
        await loadMessages(result.conversation.id)
      }
    } catch (error) {
      antdMessage.error(error instanceof Error ? error.message : '生成提醒失败')
    }
  }, [loadConversations, loadMessages, openConversation])

  const current = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  )

  const modelHint = status?.configured
    ? `模型：${status.model || '已配置'}`
    : '未配置模型（当前只会回显；请管理员在系统设置里配置 LLM，或设置 PERSONAL_AGENT_LLM_* 环境变量）'

  return (
    <div
      className="agent-chat-layout"
      style={{ display: 'flex', gap: 16, padding: 24, minHeight: 'calc(100vh - 120px)', width: '100%', minWidth: 0, boxSizing: 'border-box' }}
    >
      {/* 会话列表 */}
      <Card
        title={
          <Space size={8}>
            <RobotOutlined style={{ color: ACCENT }} />
            <span>我的助手</span>
          </Space>
        }
        extra={
          <Tooltip title="新建会话">
            <Button type="text" icon={<PlusOutlined />} onClick={() => void newConversation()} />
          </Tooltip>
        }
        style={{ width: 300, flexShrink: 0, borderRadius: 8, alignSelf: 'flex-start', minWidth: 0 }}
        styles={{ body: { padding: 8 } }}
      >
        {conversations.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有会话" />
        ) : (
          <List
            size="small"
            dataSource={conversations}
            renderItem={(conv) => {
              const kind = KIND_LABEL[conv.kind] || KIND_LABEL.chat
              const selected = conv.id === activeId
              return (
                <List.Item
                  onClick={() => openConversation(conv.id)}
                  style={{
                    cursor: 'pointer',
                    borderRadius: 6,
                    paddingLeft: 8,
                    paddingRight: 8,
                    background: selected ? '#e6f4ff' : 'transparent',
                  }}
                  actions={[
                    <Button
                      key="delete"
                      type="text"
                      size="small"
                      icon={<DeleteOutlined />}
                      onClick={(event) => void removeConversation(conv.id, event)}
                    />,
                  ]}
                >
                  <List.Item.Meta
                    avatar={
                      <Badge count={conv.unread || 0} size="small" overflowCount={9}>
                        <Avatar size={32} icon={conv.kind === 'digest' ? <BellIcon /> : <MessageOutlined />} />
                      </Badge>
                    }
                    title={
                      <Space size={6}>
                        <Text ellipsis style={{ maxWidth: 150 }}>
                          {conv.title || '未命名会话'}
                        </Text>
                        <Tag color={kind.color} style={{ borderRadius: 4, marginInlineEnd: 0 }}>
                          {kind.label}
                        </Tag>
                      </Space>
                    }
                    description={
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {relativeTime(conv.last_message_at)} · {conv.message_count} 条
                      </Text>
                    }
                  />
                </List.Item>
              )
            }}
          />
        )}
        <div style={{ padding: 8 }}>
          <Button
            block
            icon={<BulbOutlined />}
            onClick={() => void pushDigest()}
          >
            让助手整理收件箱
          </Button>
        </div>
      </Card>

      {/* 消息流 */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {!status?.configured ? (
          <Alert
            type="warning"
            showIcon
            message={<TermText text="助手还没有接上模型" />}
            description={<TermText text={modelHint} only={['llm']} />}
          />
        ) : null}

        <PushStatusBar
          onOpenConversation={openConversation}
          onSaved={() => void loadConversations()}
          refreshSignal={pushRefreshTick}
        />

        <Card
          title={
            <Space size={8}>
              <span>{current?.title || '新对话'}</span>
              {current ? (
                <Tag color={(KIND_LABEL[current.kind] || KIND_LABEL.chat).color} style={{ borderRadius: 4 }}>
                  {(KIND_LABEL[current.kind] || KIND_LABEL.chat).label}
                </Tag>
              ) : null}
            </Space>
          }
          extra={
            <Text type="secondary" style={{ fontSize: 12 }}>
              {status?.configured ? <TermText text={modelHint} only={['llm']} /> : '回显模式'}
            </Text>
          }
          style={{ borderRadius: 8, flex: 1, display: 'flex', flexDirection: 'column' }}
          styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column', minHeight: 360 } }}
        >
          <Spin spinning={loadingThread} style={{ flex: 1 }}>
            {messages.length === 0 && !loadingThread ? (
              <div style={{ marginTop: 48 }}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <Space direction="vertical" size={4}>
                      <Text>跟我聊聊今天要做什么</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        我能建任务、改期、回读确认、整理收件箱、到点提醒你，也会记住你的偏好
                      </Text>
                    </Space>
                  }
                />
                <Space wrap style={{ justifyContent: 'center', width: '100%', marginTop: 8 }}>
                  {SUGGESTIONS.map((s) => (
                    <Tag
                      key={s}
                      style={{ borderRadius: 6, cursor: 'pointer', padding: '4px 10px' }}
                      onClick={() => setDraft(s)}
                    >
                      {s}
                    </Tag>
                  ))}
                </Space>
              </div>
            ) : (
              <div style={{ maxHeight: 'calc(100vh - 330px)', overflowY: 'auto', paddingRight: 4 }}>
                <List
                  dataSource={messages}
                  split={false}
                  renderItem={(msg) => (
                    <MessageBubble key={msg.id} message={msg} />
                  )}
                />
                <div ref={bottomRef} />
              </div>
            )}
          </Spin>

          <div style={{ marginTop: 12 }}>
            <Space size={6} wrap style={{ marginBottom: 6 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                引用
              </Text>
              <Select
                size="small"
                allowClear
                showSearch
                style={{ minWidth: 220, maxWidth: 360 }}
                placeholder="挑一条我的任务带进来（可选）"
                value={pickedTaskId ?? undefined}
                optionFilterProp="label"
                options={taskOptions.map((t) => ({
                  value: t.id,
                  label: `#${t.id} ${t.title}`,
                }))}
                onChange={(value?: number) => {
                  if (!value) {
                    setPickedTaskId(null)
                    setAttachments((prev) => prev.filter((a) => a.type !== 'task'))
                    return
                  }
                  const picked = taskOptions.find((t) => t.id === value)
                  setPickedTaskId(value)
                  setAttachments((prev) => [
                    ...prev.filter((a) => a.type !== 'task'),
                    {
                      type: 'task',
                      task_id: value,
                      title: picked?.title,
                      status: picked?.status,
                    },
                  ])
                }}
                disabled={sending}
              />
              {attachments.length ? (
                <Tag
                  icon={<FileTextOutlined />}
                  closable
                  onClose={() => {
                    setAttachments([])
                    setPickedTaskId(null)
                  }}
                  style={{ borderRadius: 4 }}
                >
                  已引用 {attachments.length} 项
                </Tag>
              ) : null}
            </Space>
            {attachments.length ? (
              <AttachmentTags attachments={attachments} title="" />
            ) : null}
            <Space.Compact style={{ width: '100%' }}>
              <Input.TextArea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onPressEnter={(event) => {
                  if (!event.shiftKey) {
                    event.preventDefault()
                    void send()
                  }
                }}
                autoSize={{ minRows: 1, maxRows: 5 }}
                placeholder="问点什么，或者让我动手（Enter 发送，Shift+Enter 换行）"
                disabled={sending}
              />
              <Button
                type="primary"
                icon={<ArrowUpOutlined />}
                loading={sending}
                onClick={() => void send()}
                style={{ height: 'auto', background: ACCENT, borderColor: ACCENT }}
              >
                发送
              </Button>
            </Space.Compact>
          </div>
        </Card>
      </div>
    </div>
  )
}

function BellIcon() {
  return <ClockCircleOutlined />
}
