import { Avatar, Button, Tag, Tooltip, Typography } from 'antd'
import {
  BulbOutlined,
  FileTextOutlined,
  LinkOutlined,
  ProfileOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { useEffect, useState } from 'react'

import type { PersonalAgentChatMessage } from '../../api/personalAgent'

const { Text } = Typography

const ACCENT = '#1677ff'

/** 一条引用（任务/链接/文件/纯文本）：与后端 ``attachments_as_context`` 的字段口径一致。 */
export interface ChatAttachment {
  type?: string
  kind?: string
  id?: number | null
  task_id?: number | null
  title?: string | null
  name?: string | null
  status?: string | null
  url?: string | null
  href?: string | null
  content?: string | null
  text?: string | null
}

/** 从消息落库的 metadata 里取出用户这轮挂上的引用。 */
export function attachmentsOf(message: PersonalAgentChatMessage): ChatAttachment[] {
  const raw = (message.metadata || ({} as Record<string, unknown>)).attachments
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is ChatAttachment => !!item && typeof item === 'object')
}

function attachmentKind(item: ChatAttachment): 'task' | 'link' | 'file' | 'text' {
  const kind = String(item.type || item.kind || '').toLowerCase()
  if (kind === 'task' || kind === 'link' || kind === 'file' || kind === 'text') return kind
  if (item.task_id || item.id) return 'task'
  if (item.url || item.href) return 'link'
  if (item.name || item.title) return 'file'
  return 'text'
}

function attachmentLabel(item: ChatAttachment): string {
  const kind = attachmentKind(item)
  const title = (item.title || item.name || item.content || item.text || '').trim()
  if (kind === 'task') {
    const id = item.task_id || item.id
    const head = id ? `任务#${id}` : '任务'
    return title ? `${head} ${title}` : head
  }
  if (kind === 'link') return title || String(item.url || item.href || '链接')
  if (kind === 'file') return title || '文件'
  return title || '引用'
}

const ATTACHMENT_ICON = {
  task: <ProfileOutlined />,
  link: <LinkOutlined />,
  file: <FileTextOutlined />,
  text: <FileTextOutlined />,
} as const

const ATTACHMENT_COLOR = {
  task: 'blue',
  link: 'cyan',
  file: 'geekblue',
  text: 'default',
} as const

/** 引用标签：任务/链接/文件，点标签可跳到对应资源（没有 url 时只读）。 */
export function AttachmentTags({
  attachments,
  title = '这轮对话引用了：',
}: {
  attachments: ChatAttachment[]
  title?: string
}) {
  if (!attachments.length) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6, alignItems: 'center' }}>
      <Text type="secondary" style={{ fontSize: 11 }}>
        {title}
      </Text>
      {attachments.map((item, index) => {
        const kind = attachmentKind(item)
        const label = attachmentLabel(item)
        const url = String(item.url || item.href || '').trim()
        const tag = (
          <Tag
            color={ATTACHMENT_COLOR[kind]}
            icon={ATTACHMENT_ICON[kind]}
            style={{ borderRadius: 4, marginInlineEnd: 0, maxWidth: 220 }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {label}
            </span>
          </Tag>
        )
        return (
          <Tooltip key={`${kind}-${item.id || item.task_id || index}`} title={label}>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer">
                {tag}
              </a>
            ) : (
              tag
            )}
          </Tooltip>
        )
      })}
    </div>
  )
}

const FAILURE_CODE_HINT: Record<string, string> = {
  STREAM_HTTP: '模型接口报错',
  STREAM_NETWORK: '网络中断',
  STREAM_TIMEOUT: '模型响应超时',
  EMPTY_RESPONSE: '模型没有返回内容',
  RATE_LIMIT_EXCEEDED: '模型限流',
  TIMEOUT: '模型响应超时',
  NETWORK_ERROR: '网络异常',
  UNAVAILABLE: '模型暂时不可用',
  CONFIG: '还没有配置模型',
}

/**
 * 失败原因：从消息 metadata 里拼一句人话，告诉用户「为什么失败、要不要重试」。
 * 返回 ``null`` 表示这不是失败消息（或没有可解释的元数据）。
 */
export function failureHint(message: PersonalAgentChatMessage): string | null {
  if (message.status !== 'failed') return null
  const meta = message.metadata || ({} as Record<string, unknown>)
  const code = String(meta.error_code || '').trim()
  const error = String(meta.error || '').trim()
  const attempt = Number(meta.attempt || 0)
  const parts: string[] = []
  const mapped = FAILURE_CODE_HINT[code]
  if (mapped) parts.push(mapped)
  if (attempt > 1) parts.push(`已自动重试 ${attempt - 1} 次`)
  if (error) parts.push(error.length > 160 ? `${error.slice(0, 160)}…` : error)
  if (!parts.length) return null
  return parts.join(' · ')
}

/** 思考摘要：默认折叠，流式期间自动展开（「正在思考」）。 */
export function ReasoningTrace({ text, live }: { text: string; live: boolean }) {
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

export function ToolTrace({ calls }: { calls: PersonalAgentChatMessage['tool_calls'] }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
      {(calls || []).map((call, index) => {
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

/** 一条聊天气泡：引用标签 / 思考摘要 / 正文 / 工具轨迹 / 失败原因。 */
export function MessageBubble({ message }: { message: PersonalAgentChatMessage }) {
  const isUser = message.role === 'user'
  const failed = message.status === 'failed'
  const attachments = attachmentsOf(message)
  const hint = failureHint(message)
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
        {attachments.length ? <AttachmentTags attachments={attachments} /> : null}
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
        {failed && hint ? (
          <Text type="danger" style={{ fontSize: 11, display: 'block', marginTop: 4 }}>
            失败原因：{hint}
          </Text>
        ) : null}
        {failed ? (
          <Text type="secondary" style={{ fontSize: 11 }}>
            （发一条新消息就能重来，不用刷新页面）
          </Text>
        ) : null}
        {message.tool_calls?.length ? <ToolTrace calls={message.tool_calls} /> : null}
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
