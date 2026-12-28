import { Alert, Card, Descriptions, Empty, Spin, Space, Tag, Typography } from 'antd'
import { Link } from 'react-router-dom'
import { ClockCircleOutlined, DesktopOutlined } from '@ant-design/icons'
import type {
  BudgetUpdatePayload,
  ClientSession,
  ClientSessionCommand,
  ClientSessionEvent,
} from '../../api/clientSessions'
import {
  clientLabel,
  formatDurationMs,
  formatTime,
  formatUsageSummary,
  isTerminalState,
  processSummary,
  stateMeta,
} from './format'
import BudgetPanel from './BudgetPanel'
import SessionTakeover from './SessionTakeover'
import { FieldTips, KeyTips } from '../../components/common'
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
  onTakeover: (interrupt?: boolean) => Promise<boolean>
  onHandback: () => Promise<boolean>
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
  onTakeover,
  onHandback,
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
            {detail.client ? <Tag color="blue">{clientLabel(detail.client)}</Tag> : null}
            {detail.model ? <Tag color="cyan">{detail.model}</Tag> : null}
            {detail.metadata?.control_mode ? (
              <Tag
                color={
                  detail.metadata.control_mode === 'human'
                    ? 'orange'
                    : detail.metadata.control_mode === 'auto'
                      ? 'blue'
                      : 'default'
                }
              >
                {detail.metadata.control_mode === 'human'
                  ? '人类接管'
                  : detail.metadata.control_mode === 'auto'
                    ? '自动续跑'
                    : '手动'}
              </Tag>
            ) : null}
            {detail.task_id ? (
              <Link to={`/todo-for-ai/pages/tasks/${detail.task_id}`} style={{ fontSize: 12 }}>
                任务 #{detail.task_id}
              </Link>
            ) : null}
          </div>
          <Descriptions size="small" column={{ xs: 1, md: 2 }} colon={false}>
            <Descriptions.Item label={<FieldTips label="Session Key" tipId="clientSessions.sessionKey" content="客户端会话的唯一标识，用于服务端定位该会话进程与回放事件。" />}>
              <KeyTips tipId="clientSessions.sessionKeyValue" content="会话标识：复制后可在会话看板或日志里定位同一个会话。">
                <Text copyable style={{ fontSize: 12 }}>{detail.session_key}</Text>
              </KeyTips>
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label="工作目录" tipId="clientSessions.cwd" content="客户端进程启动时所在目录，也就是 Agent 改动代码的位置。" />}>
              <Text ellipsis style={{ maxWidth: 340 }} title={detail.cwd || ''}>
                {detail.cwd || '-'}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label="心跳" tipId="clientSessions.heartbeat" template="{{term:agentHeartbeat}}" />}>
              <ClockCircleOutlined /> {formatTime(detail.last_heartbeat_at, true)}
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label="启动时间" tipId="clientSessions.startedAt" content="会话进程启动的时间点，用于判断已持续运行多久。" />}>
              {formatTime(detail.started_at, true)}
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label="进程" tipId="clientSessions.process" content="会话对应的操作系统进程（PID/存活状态），进程消失即会话结束。" />}>
              {processSummary(detail)}
            </Descriptions.Item>
            {detail.parent_session_key ? (
              <Descriptions.Item label="父会话">
                {detail.parent_session_key}
              </Descriptions.Item>
            ) : null}
            {detail.ended_at ? (
              <Descriptions.Item label={<FieldTips label="结束时间" tipId="clientSessions.endedAt" content="会话进程退出的时间，结束后不再接收新消息。" />}>
                {formatTime(detail.ended_at, true)}
              </Descriptions.Item>
            ) : null}
            {detail.metadata?.exit_code !== undefined ? (
              <Descriptions.Item label={<FieldTips label="退出码" tipId="clientSessions.exitCode" content="进程退出状态；0 = 正常结束，非 0 多为报错或被中断。" />}>
                {String(detail.metadata.exit_code)}
              </Descriptions.Item>
            ) : null}
            {detail.metadata?.duration_ms !== undefined ? (
              <Descriptions.Item label={<FieldTips label="耗时" tipId="clientSessions.duration" content="从上一次轮次开始到结束的时长。" />}>
                {formatDurationMs(detail.metadata.duration_ms)}
              </Descriptions.Item>
            ) : null}
            {detail.metadata?.num_turns !== undefined ? (
              <Descriptions.Item label={<FieldTips label="轮次" tipId="clientSessions.numTurns" content="会话里模型交互的轮数，轮次多通常表示任务更复杂或反复修正。" />}>
                {String(detail.metadata.num_turns)}
              </Descriptions.Item>
            ) : null}
            {formatUsageSummary(detail.metadata?.usage) ? (
              <Descriptions.Item label={<FieldTips label="用量" tipId="clientSessions.usage" template="{{term:budget}} 这里是该会话实际消耗的 token 与费用。" />}>
                {formatUsageSummary(detail.metadata?.usage)}
              </Descriptions.Item>
            ) : null}
            {detail.metadata?.timed_out === true ? (
              <Descriptions.Item label="执行超时">是</Descriptions.Item>
            ) : null}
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
        onTakeover={onTakeover}
        onHandback={onHandback}
      />

      <Timeline events={events} loading={loading} />
    </Space>
  )
}

export default SessionDetail
