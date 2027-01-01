import { Avatar, Badge, Empty, Spin } from 'antd'
import type { InboxConversationItem } from '../../api/inbox'
import { PeerTag } from './PeerTag'
import { avatarText, formatInboxTime } from './types'
import { TermText } from '../../components/common'

interface InboxConversationListProps {
  conversations: InboxConversationItem[]
  loading: boolean
  selectedThreadKey: string | null
  onSelect: (conversation: InboxConversationItem) => void
}

export function InboxConversationList({
  conversations,
  loading,
  selectedThreadKey,
  onSelect,
}: InboxConversationListProps) {
  return (
    <aside className="inbox-sidebar">
      <div className="inbox-sidebar-title">会话列表</div>
      {loading && conversations.length === 0 ? (
        <div className="inbox-center">
          <Spin />
        </div>
      ) : conversations.length === 0 ? (
        <Empty
          className="inbox-empty"
          description="暂无会话，点击「新建会话」开始沟通"
        />
      ) : (
        <div className="inbox-conversation-list">
          {conversations.map((conv) => {
            const active = conv.thread_key === selectedThreadKey
            const peer = conv.peer
            return (
              <button
                type="button"
                key={conv.thread_key}
                data-testid={`inbox-conversation-${conv.thread_key}`}
                className={`inbox-conversation${active ? ' is-active' : ''}`}
                onClick={() => onSelect(conv)}
              >
                <Avatar size={34} src={peer.avatar_url || undefined}>
                  {avatarText(peer.display_name)}
                </Avatar>
                <span className="inbox-conversation-main">
                  <span className="inbox-conversation-top">
                    <span className="inbox-conversation-name">
                      <TermText text={peer.display_name} only={['agent']} />
                    </span>
                    {conv.unread_count > 0 && (
                      <Badge
                        count={conv.unread_count}
                        size="small"
                        data-testid={`inbox-conversation-unread-${conv.thread_key}`}
                      />
                    )}
                  </span>
                  <span className="inbox-conversation-sub">
                    <PeerTag peer={peer} />
                    <span className="inbox-conversation-preview">
                      {conv.last_message?.content || ''}
                    </span>
                  </span>
                </span>
                <span className="inbox-conversation-time">
                  {formatInboxTime(conv.last_message_at || conv.last_message?.created_at)}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </aside>
  )
}
