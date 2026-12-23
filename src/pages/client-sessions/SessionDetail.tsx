import { Alert, Card, Descriptions, Empty, Spin, Space, Tag, Typography } from 'antd'
import { ClockCircleOutlined, DesktopOutlined } from '@ant-design/icons'
import type {
  BudgetUpdatePayload,
  ClientSession,
  ClientSessionCommand,
  ClientSessionEvent,
} from '../../api/clientSessions'
import { formatTime, isTerminalState, stateMeta } from './format'
import BudgetPanel from './BudgetPanel'
import SessionTakeover from './SessionTakeover'
import Timeline from './Timeline'

const { Text, Title } = Typography

interface Props {
  detail: ClientSession | null
  events: ClientSessionEvent[]
  commands: ClientSessionCommand[]
  loading: boolean
  error: string
  actionLoading: string | null
  onSendMessage: (text: string) => Promise<boolean>
  onInterrupt: () => Promise<boolean>
  onStop: () => Promise<boolean>
  onResume: () => Promise<boolean>
  onUpdateBudget: (payload: BudgetUpdatePayload) => Promise<boolean>
}

const SessionDetail: React.FC<Props> = ({
  detail,
  events,
  commands,
  loading,
  error,
  actionLoading,
  onSendMessage,
  onInterrupt,
  onStop,
  onResume,
  onUpdateBudget,
}) => {
  if (!detail) {
    return (
      <Card variant="borderless" style={{ borderRadius: 8 }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <Spin tip="加载会话详情…" />
          </div>
        ) : (
          <Empty description="从左侧选择一个会话查看事件流并接管" />
        )}
      </Card>
    )
  }

  const eff = detail.effective_state || detail.state
  const meta = stateMeta(eff)
  const terminal = isTerminalState(eff)
  const percent = Math.max(0, Math.min(100, detail.progress_percent || 0))

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      {error ? <Alert type="warning" showIcon message={error} /> : null}
      <Card variant="borderless" style={{ borderRadius: 8 }}>
        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <DesktopOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <Title level={4} style={{ margin: 0 }}>
              {detail.title || `Claude 会话 ${detail.session_key.slice(0, 8)}`}
            </Title>
            <Tag color={meta.color}>{meta.label}</Tag>
            {detail.client ? <Tag>{detail.client}</Tag> : null}
            {detail.model ? <Tag color="cyan">{detail.model}</Tag> : null}
          </div>
          <Descriptions size="small" column={{ xs: 1, md: 2 }} colon={false}>
            <Descriptions.Item label="Session Key">
              <Text copyable style={{ fontSize: 12 }}>{detail.session_key}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="工作目录">
              <Text ellipsis style={{ maxWidth: 340 }} title={detail.cwd || ''}>
                {detail.cwd || '-'}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="心跳">
              <ClockCircleOutlined /> {formatTime(detail.last_heartbeat_at, true)}
            </Descriptions.Item>
            <Descriptions.Item label="启动时间">
              {formatTime(detail.started_at, true)}
              {detail.pid ? ` · PID ${detail.pid}` : ''}
            </Descriptions.Item>
          </Descriptions>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {detail.progress_note || '暂无进度说明'}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>{percent}%</Text>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: '#f0f0f0', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${percent}%`,
                  height: '100%',
                  borderRadius: 3,
                  background: detail.budget.exceeded ? '#fa8c16' : '#1677ff',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        </Space>
      </Card>

      <BudgetPanel
        key={detail.session_key}
        budget={detail.budget}
        disabled={terminal}
        loading={actionLoading === 'budget'}
        onUpdate={onUpdateBudget}
      />

      <SessionTakeover
        disabled={terminal}
        exceeded={detail.budget.exceeded}
        actionLoading={actionLoading}
        commands={commands}
        onSendMessage={onSendMessage}
        onInterrupt={onInterrupt}
        onStop={onStop}
        onResume={onResume}
      />

      <Timeline events={events} loading={loading} />
    </Space>
  )
}

export default SessionDetail
