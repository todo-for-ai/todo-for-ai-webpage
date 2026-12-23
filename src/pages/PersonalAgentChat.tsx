import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Avatar,
  Button,
  Card,
  Input,
  List,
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
  MessageOutlined,
  PlusOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams } from 'react-router-dom'
import {
  personalAgentApi,
  type PersonalAgentChatMessage,
  type PersonalAgentChatStatus,
  type PersonalAgentConversation,
} from '../api/personalAgent'

const { Text } = Typography

/** 本页强调色：主题主色是绿色，聊天气泡用蓝色更符合「助手」语义。 */
const ACCENT = '#1677ff'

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

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (activeId) void loadMessages(activeId)
  }, [activeId, loadMessages])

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
    const tempId = -Date.now()
    const optimistic: PersonalAgentChatMessage = {
      id: tempId,
      role: 'user',
      content: text,
      status: 'done',
      tool_calls: [],
      metadata: {},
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
        { text, conversation_id: activeId },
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
              ...m, status: 'failed',
              content: m.content || `这次没能拿到回复：${msg}`,
            }))
          },
        },
      )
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
  }, [activeId, draft, loadConversations, loadMessages, openConversation, sending])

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
    <div style={{ display: 'flex', gap: 16, padding: 24, minHeight: 'calc(100vh - 120px)', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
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
        style={{ width: 300, flexShrink: 0, borderRadius: 8, alignSelf: 'flex-start' }}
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
                    avatar={<Avatar size={32} icon={conv.kind === 'digest' ? <BellIcon /> : <MessageOutlined />} />}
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
          <Alert type="warning" showIcon message="助手还没有接上模型" description={modelHint} />
        ) : null}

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
              {status?.configured ? modelHint : '回显模式'}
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

function MessageBubble({ message }: { message: PersonalAgentChatMessage }) {
  const isUser = message.role === 'user'
  const failed = message.status === 'failed'
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 12,
      }}
    >
      {!isUser ? (
        <Avatar size={30} icon={<RobotOutlined />} style={{ background: ACCENT, marginRight: 8, flexShrink: 0 }} />
      ) : null}
      <div style={{ maxWidth: '78%' }}>
        {!isUser && message.reasoning ? (
          <ReasoningTrace text={message.reasoning} live={message.status === 'pending'} />
        ) : null}
        <div
          style={{
            background: isUser ? ACCENT : failed ? '#fff2f0' : '#f5f5f5',
            color: isUser ? '#fff' : failed ? '#cf1322' : 'inherit',
            padding: '10px 14px',
            borderRadius: 8,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            border: failed ? '1px solid #ffccc7' : 'none',
          }}
        >
          {message.content || (message.status === 'pending' ? '…' : '')}
        </div>
        {message.tool_calls?.length ? (
          <ToolTrace calls={message.tool_calls} />
        ) : null}
        {!isUser ? (
          <Text type="secondary" style={{ fontSize: 11 }}>
            {message.model ? `${message.model} · ` : ''}
            {message.tokens_in || message.tokens_out
              ? `${message.tokens_in || 0}↑ ${message.tokens_out || 0}↓ · `
              : ''}
            {relativeTime(message.created_at)}
          </Text>
        ) : null}
      </div>
    </div>
  )
}

/** 思考摘要：默认折叠，流式期间自动展开（「正在思考」）。 */
function ReasoningTrace({ text, live }: { text: string; live: boolean }) {
  const [open, setOpen] = useState(live)
  useEffect(() => {
    if (live) setOpen(true)
  }, [live])
  return (
    <div style={{ marginBottom: 6 }}>
      <Button
        type="text"
        size="small"
        icon={<BulbOutlined />}
        onClick={() => setOpen((v) => !v)}
        style={{ paddingInline: 0, color: '#8c8c8c', fontSize: 12 }}
      >
        {live ? '正在思考…' : `思考过程（${text.length} 字）`}
      </Button>
      {open ? (
        <div
          style={{
            background: '#fafafa',
            border: '1px dashed #d9d9d9',
            borderRadius: 6,
            padding: '6px 10px',
            color: '#595959',
            fontSize: 12,
            whiteSpace: 'pre-wrap',
            maxHeight: 160,
            overflowY: 'auto',
          }}
        >
          {text}
        </div>
      ) : null}
    </div>
  )
}

function ToolTrace({ calls }: { calls: PersonalAgentChatMessage['tool_calls'] }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
      {calls.map((call, index) => {
        const ok = call.status === 'ok'
        return (
          <Tooltip
            key={`${call.call_id || index}`}
            title={
              <div style={{ maxWidth: 360, whiteSpace: 'pre-wrap' }}>
                {call.error ? `错误：${call.error}` : call.result || '执行中'}
              </div>
            }
          >
            <Tag
              color={ok ? 'green' : call.status === 'error' ? 'red' : 'default'}
              style={{ borderRadius: 4, cursor: 'default', marginInlineEnd: 0 }}
              icon={<ThunderboltOutlined />}
            >
              {call.name}
            </Tag>
          </Tooltip>
        )
      })}
    </div>
  )
}
