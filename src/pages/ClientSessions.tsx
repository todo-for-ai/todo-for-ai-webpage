import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, Card, Col, Row, Space, Typography } from 'antd'
import { LaptopOutlined } from '@ant-design/icons'
import { SessionDetail, SessionList, useClientSessions } from './client-sessions'

const { Title, Text } = Typography

/**
 * 本地 Claude Code 会话看板：查看 7×24 长驻会话的状态、事件流与预算用量，
 * 并从平台侧下发消息 / 中断 / 停止 / 恢复 / 人工接管 / 交还自动 / 预算调整指令。
 */
const ClientSessions: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialKey = searchParams.get('session') || ''

  const handleKeyChange = useCallback(
    (key: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (key) next.set('session', key)
          else next.delete('session')
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const state = useClientSessions({ initialKey, onKeyChange: handleKeyChange })

  return (
    <div>
      <Card variant="borderless" style={{ marginBottom: 12, borderRadius: 8 }}>
        <Space direction="vertical" size={6} style={{ width: '100%' }}>
          <Space>
            <LaptopOutlined style={{ fontSize: 20, color: '#1677ff' }} />
            <Title level={4} style={{ margin: 0 }}>本地 Claude Code 会话</Title>
          </Space>
          <Text type="secondary">
            本机 runner（scripts/todo4ai-claude-session）上报的长驻会话；可实时查看状态、事件流和预算用量，
            并在平台侧接管：发消息、人工接管、交还自动模式、中断当前轮次、停止会话、恢复自动续跑、追加或调整预算。
          </Text>
        </Space>
      </Card>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12, borderRadius: 8 }}
        message="会话接入方式"
        description={
          <span>
            本机执行 <code>scripts/todo4ai-claude-session --token-file ~/.todo4ai/api_token --keep-working --time-budget 8h --token-budget 500000 --cost-budget 5</code>{' '}
            启动后，会在列表中实时出现；预算用尽时按策略暂停（追加预算自动恢复）或停止。
          </span>
        }
      />

      <Row gutter={[12, 12]}>
        <Col xs={24} lg={8} xl={7}>
          <SessionList
            sessions={state.sessions}
            summary={state.summary}
            selectedKey={state.selectedKey}
            loading={state.listLoading}
            error={state.listError}
            onSelect={state.selectSession}
            onRefresh={() => state.refresh()}
          />
        </Col>
        <Col xs={24} lg={16} xl={17}>
          <SessionDetail
            detail={state.detail}
            events={state.events}
            commands={state.commands}
            loading={state.detailLoading}
            error={state.detailError}
            actionLoading={state.actionLoading}
            onSendMessage={state.sendMessage}
            onInterrupt={state.interrupt}
            onStop={state.stop}
            onResume={state.resume}
            onTakeover={state.takeover}
            onHandback={state.handback}
            onUpdateBudget={state.updateBudget}
          />
        </Col>
      </Row>
    </div>
  )
}

export default ClientSessions
