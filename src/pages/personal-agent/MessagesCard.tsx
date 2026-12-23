import { Avatar, Badge, Button, Card, Empty, List, Segmented, Space, Tag, Typography } from 'antd'
import { CheckOutlined, MailOutlined, RobotOutlined } from '@ant-design/icons'
import type { PersonalAgentMessage } from '../../api/personalAgent'

const { Text, Paragraph } = Typography

interface MessagesCardProps {
  messages: PersonalAgentMessage[]
  direction: 'incoming' | 'outgoing'
  unreadCount: number
  onSwitchDirection: (direction: 'incoming' | 'outgoing') => void
  onMarkRead: (messageIds?: number[], all?: boolean) => void
}

function formatTime(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN')
}

/**
 * Personal Agent 私信收件箱：收到的 / 发出的切换、未读标记与批量已读。
 */
export default function MessagesCard(props: MessagesCardProps) {
  const { messages, direction, unreadCount, onSwitchDirection, onMarkRead } = props

  return (
    <Card
      title={
        <Space size={8}>
          <MailOutlined style={{ color: '#1677ff' }} />
          私信
          {unreadCount > 0 ? (
            <Badge count={unreadCount} size="small" style={{ backgroundColor: '#fa8c16' }} />
          ) : null}
        </Space>
      }
      style={{ borderRadius: 8 }}
      extra={
        direction === 'incoming' && unreadCount > 0 ? (
          <Button size="small" type="link" onClick={() => onMarkRead(undefined, true)}>
            全部已读
          </Button>
        ) : null
      }
    >
      <Segmented
        size="small"
        block
        value={direction}
        onChange={(value) => onSwitchDirection(value as 'incoming' | 'outgoing')}
        options={[
          { label: '收到的', value: 'incoming' },
          { label: '发出的', value: 'outgoing' },
        ]}
        style={{ marginBottom: 12 }}
      />

      {messages.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={direction === 'incoming' ? '还没有收到私信' : '还没有发出私信'}
        />
      ) : (
        <List
          size="small"
          dataSource={messages}
          renderItem={(item) => {
            const showUnread = direction === 'incoming' && item.unread
            return (
              <List.Item
                style={{ alignItems: 'flex-start' }}
                actions={
                  showUnread
                    ? [
                        <Button
                          key="read"
                          size="small"
                          type="link"
                          icon={<CheckOutlined />}
                          onClick={() => onMarkRead([item.id])}
                        >
                          已读
                        </Button>,
                      ]
                    : undefined
                }
              >
                <List.Item.Meta
                  avatar={<Avatar icon={<RobotOutlined />} style={{ backgroundColor: '#1677ff' }} />}
                  title={
                    <Space size={6} wrap>
                      <Text strong>
                        {direction === 'incoming'
                          ? item.from_agent_name || `代理 #${item.from_agent_id}`
                          : item.to_agent_name || `代理 #${item.to_agent_id}`}
                      </Text>
                      {showUnread ? <Tag color="orange" style={{ borderRadius: 4 }}>未读</Tag> : null}
                      {item.task?.title ? (
                        <Tag color="cyan" style={{ borderRadius: 4 }}>
                          {item.task.title}
                        </Tag>
                      ) : null}
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                      <Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                        {item.content}
                      </Paragraph>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {formatTime(item.created_at)}
                      </Text>
                    </Space>
                  }
                />
              </List.Item>
            )
          }}
        />
      )}
    </Card>
  )
}
