import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  List,
  Row,
  Space,
  Spin,
  Statistic,
  Tag,
  Typography,
} from 'antd'
import {
  ClockCircleOutlined,
  MailOutlined,
  MessageOutlined,
  ReloadOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { PersonalAgentPeer } from '../api/personalAgent'
import { usePersonalAgent } from './personal-agent/usePersonalAgent'
import ProfileCard from './personal-agent/ProfileCard'
import MemoryCard from './personal-agent/MemoryCard'
import PeersCard from './personal-agent/PeersCard'
import MessagesCard from './personal-agent/MessagesCard'
import DelegationsCard from './personal-agent/DelegationsCard'
import PeerActionModal, { type PeerActionMode } from './personal-agent/PeerActionModal'
import { FieldTips, TermText } from '../components/common'

const { Title, Paragraph, Text } = Typography

/**
 * Personal Agent 页面：个人代理的画像配置、个人记忆、同侪发现，
 * 以及与其他用户 Personal Agent 的私信 / 任务委托。
 */
export default function PersonalAgentPage() {
  const pa = usePersonalAgent()
  const navigate = useNavigate()
  const [peer, setPeer] = useState<PersonalAgentPeer | null>(null)
  const [peerMode, setPeerMode] = useState<PeerActionMode>(null)

  const pendingIncoming = pa.incoming.filter((item) => item.status === 'pending').length
  const pendingOutgoing = pa.outgoing.filter((item) => item.status === 'pending').length
  const activeAssignments = pa.context?.active_assignments || []
  const recallHits = pa.context?.memory_hits || []

  const openPeerAction = (mode: PeerActionMode, target: PersonalAgentPeer) => {
    setPeer(target)
    setPeerMode(mode)
  }

  return (
    <div style={{ padding: 24, width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Title level={2} style={{ marginBottom: 4 }}>
            <Space>
              <RobotOutlined style={{ color: '#1677ff' }} />
              个人代理
            </Space>
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            <TermText text="你的 Personal Agent 持有个人人格与偏好记忆，可代表你与同事的代理协作。" />
          </Paragraph>
        </Col>
        <Col>
          <Space>
            <Button
              type="primary"
              icon={<MessageOutlined />}
              onClick={() => navigate('/todo-for-ai/pages/personal-agent/chat')}
            >
              和助手对话
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void pa.refreshAll()} loading={pa.loading}>
              刷新
            </Button>
          </Space>
        </Col>
      </Row>

      {!pa.loading && !pa.profile?.workspace_id ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16, borderRadius: 8 }}
          message="尚未加入组织"
          description="个人记忆与同侪发现依赖工作区。加入组织后刷新即可启用。"
        />
      ) : null}

      <Spin spinning={pa.loading}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 8 }}>
              <Statistic
                title={<FieldTips label="待我处理的委托" tipId="personalAgent.pendingIncoming" template="{{term:taskDelegation}} 这里是别人/AI 委托给我、我还没处理的条数。" />}
                value={pendingIncoming}
                prefix={<ClockCircleOutlined style={{ color: '#fa8c16' }} />}
                valueStyle={{ color: '#fa8c16' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 8 }}>
              <Statistic
                title={<FieldTips label="等待对方确认" tipId="personalAgent.pendingOutgoing" template="{{term:taskDelegation}} 我发起、等对方接收或确认的委托条数。" />}
                value={pendingOutgoing}
                prefix={<ClockCircleOutlined style={{ color: '#1677ff' }} />}
                valueStyle={{ color: '#1677ff' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 8 }}>
              <Statistic
                title={<FieldTips label="活跃任务分配" tipId="personalAgent.activeAssignments" template="{{term:task}} 已分配给我、尚未完成的活跃任务数。" />}
                value={activeAssignments.length}
                prefix={<ThunderboltOutlined style={{ color: '#13c2c2' }} />}
                valueStyle={{ color: '#13c2c2' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card style={{ borderRadius: 8 }}>
              <Statistic
                title={<FieldTips label="未读私信" tipId="personalAgent.unreadMessages" template="{{term:inboxUnread}}" />}
                value={pa.unreadCount}
                prefix={<MailOutlined style={{ color: '#52c41a' }} />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>

          <Col xs={24} lg={15}>
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <ProfileCard profile={pa.profile} onSave={pa.updateProfile} />
              <MemoryCard
                memories={pa.memories}
                onAdd={pa.addMemory}
                onForget={pa.forgetMemory}
                onEdit={pa.editMemory}
                onSearch={(query) => pa.searchMemories(query)}
              />
              <PeersCard
                peers={pa.peers}
                onSearch={pa.searchPeers}
                onMessage={(target) => openPeerAction('message', target)}
                onDelegate={(target) => openPeerAction('delegate', target)}
              />
            </Space>
          </Col>

          <Col xs={24} lg={9}>
            <Space direction="vertical" size={16} style={{ width: '100%' }}>
              <MessagesCard
                messages={pa.messages}
                direction={pa.messageDirection}
                unreadCount={pa.unreadCount}
                onSwitchDirection={(direction) => void pa.switchMessageDirection(direction)}
                onMarkRead={(messageIds, all) => void pa.markMessagesRead(messageIds, all)}
              />
              <DelegationsCard
                incoming={pa.incoming}
                outgoing={pa.outgoing}
                onDecide={pa.decideDelegation}
                onCancel={pa.cancelDelegation}
              />
              <Card
                title="代理运行上下文"
                style={{ borderRadius: 8 }}
                extra={<Tag color="cyan" style={{ borderRadius: 4 }}>注入用</Tag>}
              >
                <Text strong>人格</Text>
                <Paragraph type="secondary" style={{ marginBottom: 12 }}>
                  {pa.context?.personal_agent?.persona || '未设置人格自述'}
                </Paragraph>
                <Text strong>活跃任务分配</Text>
                {activeAssignments.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="暂无活跃分配"
                    style={{ margin: '8px 0 12px' }}
                  />
                ) : (
                  <List
                    size="small"
                    dataSource={activeAssignments}
                    renderItem={(assignment) => (
                      <List.Item style={{ paddingLeft: 0, paddingRight: 0 }}>
                        <Space size={6} wrap>
                          <Tag color="blue" style={{ borderRadius: 4 }}>
                            {assignment.state || 'active'}
                          </Tag>
                          <Text>{assignment.task?.title || `任务 #${assignment.task_id}`}</Text>
                        </Space>
                      </List.Item>
                    )}
                  />
                )}
                <Text strong>记忆召回</Text>
                {recallHits.length === 0 ? (
                  <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                    在上方「个人记忆」搜索框输入关键词回车，即按该关键词召回。
                  </Paragraph>
                ) : (
                  <List
                    size="small"
                    dataSource={recallHits}
                    renderItem={(hit) => (
                      <List.Item style={{ paddingLeft: 0, paddingRight: 0 }}>
                        <Space direction="vertical" size={0}>
                          <Space size={6} wrap>
                            {hit.scope ? (
                              <Tag color="cyan" style={{ borderRadius: 4 }}>{hit.scope}</Tag>
                            ) : null}
                            <Text strong>{hit.title || hit.kind}</Text>
                          </Space>
                          <Text type="secondary">{hit.snippet}</Text>
                        </Space>
                      </List.Item>
                    )}
                  />
                )}
              </Card>
            </Space>
          </Col>
        </Row>
      </Spin>

      <PeerActionModal
        mode={peerMode}
        peer={peer}
        onClose={() => setPeerMode(null)}
        onSendMessage={pa.sendMessage}
        onCreateDelegation={pa.createDelegation}
      />
    </div>
  )
}
