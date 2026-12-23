import { Button, Card, Empty, List, Popconfirm, Space, Tag, Typography } from 'antd'
import {
  CheckOutlined,
  CloseOutlined,
  SwapOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import type { DelegationStatus, PersonalAgentDelegation } from '../../api/personalAgent'

const { Text, Paragraph } = Typography

interface Props {
  incoming: PersonalAgentDelegation[]
  outgoing: PersonalAgentDelegation[]
  onDecide: (delegationId: number, decision: 'accept' | 'decline') => Promise<unknown>
  onCancel: (delegationId: number) => Promise<unknown>
}

const STATUS_META: Record<DelegationStatus, { color: string; label: string }> = {
  pending: { color: 'orange', label: '待处理' },
  accepted: { color: 'green', label: '已接受' },
  declined: { color: 'default', label: '已拒绝' },
  cancelled: { color: 'default', label: '已取消' },
}

export default function DelegationsCard({ incoming, outgoing, onDecide, onCancel }: Props) {
  const pendingIncoming = incoming.filter((item) => item.status === 'pending')
  const pendingOutgoing = outgoing.filter((item) => item.status === 'pending')

  return (
    <Card
      title={
        <Space>
          <SwapOutlined style={{ color: '#1677ff' }} />
          <span>任务委托</span>
          <Tag color="orange" style={{ borderRadius: 4 }}>
            {pendingIncoming.length} 待我处理
          </Tag>
        </Space>
      }
      style={{ borderRadius: 8 }}
    >
      <Text strong>收到的委托</Text>
      {pendingIncoming.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="没有待处理的委托"
          style={{ margin: '12px 0' }}
        />
      ) : (
        <List
          size="small"
          style={{ marginTop: 8 }}
          dataSource={pendingIncoming}
          renderItem={(delegation) => (
            <List.Item
              actions={[
                <Button
                  key="accept"
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => void onDecide(delegation.id, 'accept')}
                >
                  接受
                </Button>,
                <Button
                  key="decline"
                  size="small"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => void onDecide(delegation.id, 'decline')}
                >
                  拒绝
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space size={6} wrap>
                    <Tag color={STATUS_META[delegation.status].color} style={{ borderRadius: 4 }}>
                      {STATUS_META[delegation.status].label}
                    </Tag>
                    <Text strong>{delegation.task?.title || `任务 #${delegation.task_id}`}</Text>
                  </Space>
                }
                description={
                  <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                    来自 {delegation.from_agent_name || `Agent #${delegation.from_agent_id}`}
                    {delegation.note ? ` · ${delegation.note}` : ''}
                  </Paragraph>
                }
              />
            </List.Item>
          )}
        />
      )}

      <Space style={{ marginTop: 16 }}>
        <SyncOutlined style={{ color: '#13c2c2' }} />
        <Text strong>我发出的委托</Text>
      </Space>
      {pendingOutgoing.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="没有等待对方确认的委托"
          style={{ margin: '12px 0' }}
        />
      ) : (
        <List
          size="small"
          style={{ marginTop: 8 }}
          dataSource={pendingOutgoing}
          renderItem={(delegation) => (
            <List.Item
              actions={[
                <Popconfirm
                  key="cancel"
                  title="取消这条委托？"
                  okText="取消委托"
                  cancelText="保留"
                  onConfirm={() => void onCancel(delegation.id)}
                >
                  <Button size="small" type="text" danger>
                    撤回
                  </Button>
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space size={6} wrap>
                    <Tag color="orange" style={{ borderRadius: 4 }}>
                      待确认
                    </Tag>
                    <Text strong>{delegation.task?.title || `任务 #${delegation.task_id}`}</Text>
                  </Space>
                }
                description={
                  <Text type="secondary">
                    发给 {delegation.to_agent_name || `Agent #${delegation.to_agent_id}`}
                  </Text>
                }
              />
            </List.Item>
          )}
        />
      )}
    </Card>
  )
}
