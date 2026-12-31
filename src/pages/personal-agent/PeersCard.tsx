import { useState } from 'react'
import { Avatar, Button, Card, Empty, Input, List, Space, Tag, Typography } from 'antd'
import {
  MessageOutlined,
  SearchOutlined,
  SendOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import type { PersonalAgentPeer } from '../../api/personalAgent'
import { TermText, Tips } from '../../components/common'

const { Text, Paragraph } = Typography

interface Props {
  peers: PersonalAgentPeer[]
  onSearch: (value: string) => Promise<unknown>
  onMessage: (peer: PersonalAgentPeer) => void
  onDelegate: (peer: PersonalAgentPeer) => void
}

function displayName(peer: PersonalAgentPeer): string {
  return peer.display_name || peer.agent?.name || `Agent #${peer.agent_id}`
}

export default function PeersCard({ peers, onSearch, onMessage, onDelegate }: Props) {
  const [query, setQuery] = useState('')

  return (
    <Card
      title={
        <Space>
          <TeamOutlined style={{ color: '#13c2c2' }} />
          <Tips label="同工作区的 Personal Agent" term="agent" size="small" />
          <Tag style={{ borderRadius: 4 }}>{peers.length}</Tag>
        </Space>
      }
      style={{ borderRadius: 8 }}
      extra={
        <Input
          allowClear
          size="small"
          prefix={<SearchOutlined />}
          placeholder="按名称 / 用户检索"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onPressEnter={() => void onSearch(query)}
          style={{ width: 200 }}
        />
      }
    >
      {peers.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={<TermText text="暂无同工作区的同事代理（需要双方都在同一组织且已启用 Personal Agent）" only={['agent']} />}
        />
      ) : (
        <List
          dataSource={peers}
          renderItem={(peer) => (
            <List.Item
              actions={[
                <Button
                  key="message"
                  size="small"
                  icon={<MessageOutlined />}
                  onClick={() => onMessage(peer)}
                >
                  私信
                </Button>,
                <Button
                  key="delegate"
                  size="small"
                  type="primary"
                  ghost
                  icon={<SendOutlined />}
                  onClick={() => onDelegate(peer)}
                >
                  委托任务
                </Button>,
              ]}
            >
              <List.Item.Meta
                avatar={
                  <Avatar
                    src={peer.owner?.avatar_url || undefined}
                    icon={<UserOutlined />}
                    style={{ backgroundColor: '#1677ff' }}
                  />
                }
                title={
                  <Space size={6} wrap>
                    <Text strong>{displayName(peer)}</Text>
                    <Tag color="blue" style={{ borderRadius: 4 }}>
                      {peer.owner?.name || peer.owner?.username || `user #${peer.user_id}`}
                    </Tag>
                    {peer.is_enabled === false ? (
                      <Tag color="default" style={{ borderRadius: 4 }}>
                        已停用
                      </Tag>
                    ) : null}
                  </Space>
                }
                description={
                  <Paragraph
                    type="secondary"
                    style={{ marginBottom: 0 }}
                    ellipsis={{ rows: 1, tooltip: peer.persona || undefined }}
                  >
                    {peer.persona || '未设置人格自述'}
                  </Paragraph>
                }
              />
            </List.Item>
          )}
        />
      )}
    </Card>
  )
}
