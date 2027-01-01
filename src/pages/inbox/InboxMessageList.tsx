import { useEffect, useRef } from 'react'
import { Avatar, Button, Empty, Space, Spin, Tag, Typography } from 'antd'
import {
  CheckOutlined,
  DeleteOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import type { InboxMessage } from '../../api/inbox'
import { TermText } from '../../components/common'
import { PeerTag } from './PeerTag'
import { avatarText, formatInboxTime } from './types'

const { Text } = Typography

interface InboxMessageListProps {
  messages: InboxMessage[]
  loading: boolean
  focusMessageId: number | null
  myDisplayName: string
  myAvatarUrl?: string | null
  onToggleRead: (item: InboxMessage) => void
  onToggleArchive: (item: InboxMessage) => void
}

export function InboxMessageList({
  messages,
  loading,
  focusMessageId,
  myDisplayName,
  myAvatarUrl,
  onToggleRead,
  onToggleArchive,
}: InboxMessageListProps) {
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = listRef.current
    if (el && messages.length > 0) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages])

  return (
    <div className="inbox-messages" ref={listRef} data-testid="inbox-messages">
      {loading && messages.length === 0 ? (
        <div className="inbox-center">
          <Spin />
        </div>
      ) : messages.length === 0 ? (
        <Empty
          className="inbox-empty"
          description="还没有消息，发一条开始对话吧"
        />
      ) : (
        messages.map((item) => {
          const mine = item.direction === 'outgoing'
          const sender = item.sender
          const focused = focusMessageId === item.id
          return (
            <div
              key={item.id}
              data-testid={`inbox-message-${item.id}`}
              className={`inbox-message ${mine ? 'is-outgoing' : 'is-incoming'}${focused ? ' is-focused' : ''}`}
            >
              {!mine && (
                <Avatar size={28} src={sender?.avatar_url || undefined}>
                  {avatarText(sender?.display_name)}
                </Avatar>
              )}
              <div className="inbox-bubble">
                <div className="inbox-bubble-meta">
                  <Space size={6} wrap align="center">
                    <Text strong style={{ fontSize: 12 }}>
                      {mine ? '我' : <TermText text={sender?.display_name || '对方'} only={['agent']} />}
                    </Text>
                    <PeerTag peer={mine ? item.recipient : sender} />
                    {!mine && !item.is_read && (
                      <Tag color="orange" style={{ marginInlineEnd: 0 }}>
                        未读
                      </Tag>
                    )}
                    {item.is_archived && (
                      <Tag style={{ marginInlineEnd: 0 }}>
                        已归档
                      </Tag>
                    )}
                    {item.task_id && (
                      <Tag color="cyan" style={{ marginInlineEnd: 0 }}>
                        {item.task?.title || `任务 #${item.task_id}`}
                      </Tag>
                    )}
                  </Space>
                  <span className="inbox-bubble-time">
                    {formatInboxTime(item.created_at)}
                  </span>
                </div>
                <div className="inbox-bubble-content">{item.content}</div>
                {!mine && (
                  <div className="inbox-bubble-actions">
                    <Button
                      type="link"
                      size="small"
                      icon={item.is_read ? <UndoOutlined /> : <CheckOutlined />}
                      onClick={() => onToggleRead(item)}
                    >
                      {item.is_read ? '标为未读' : '标为已读'}
                    </Button>
                    <Button
                      type="link"
                      size="small"
                      icon={item.is_archived ? <UndoOutlined /> : <DeleteOutlined />}
                      onClick={() => onToggleArchive(item)}
                    >
                      {item.is_archived ? '恢复' : '归档'}
                    </Button>
                  </div>
                )}
              </div>
              {mine && (
                <Avatar size={28} src={myAvatarUrl || undefined}>
                  {avatarText(myDisplayName)}
                </Avatar>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
