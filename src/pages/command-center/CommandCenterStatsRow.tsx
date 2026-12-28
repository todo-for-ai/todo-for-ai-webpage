/**
 * 指挥中心总览统计行
 *
 * 展示活跃 Agent、繁忙/离线、活跃冲突、高危安全事件四个统计卡片。
 */
import { Card, Col, Row, Statistic } from 'antd'
import { ApiOutlined, ThunderboltOutlined, WarningOutlined, SafetyOutlined } from '@ant-design/icons'
import type { FC } from 'react'
import { FieldTips } from '../../components/common'

interface CommandCenterStatsRowProps {
  totalAgents: number
  activeAgents: number
  busyAgents: number
  offlineAgents: number
  conflictActive: number
  criticalEvents: number
}

const CommandCenterStatsRow: FC<CommandCenterStatsRowProps> = ({
  totalAgents,
  activeAgents,
  busyAgents,
  offlineAgents,
  conflictActive,
  criticalEvents,
}) => (
  <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
    <Col xs={12} sm={6}>
      <Card variant="borderless">
        <Statistic
          title={<FieldTips label="活跃 Agent" tipId="commandCenter.stat.activeAgents" template="{{term:agentStatus}} 这里指最近有心跳、可接单的 Agent 数量。" />}
          value={activeAgents}
          suffix={totalAgents ? `/ ${totalAgents}` : ''}
          valueStyle={{ color: '#52c41a' }}
          prefix={<ApiOutlined />}
        />
      </Card>
    </Col>
    <Col xs={12} sm={6}>
      <Card variant="borderless">
        <Statistic
          title={<FieldTips label="繁忙 / 离线" tipId="commandCenter.stat.busyOffline" content="繁忙 = 正在执行任务占用容量；离线 = 长时间没有心跳，需要排查是否掉线或卡死。" />}
          value={busyAgents}
          suffix={`/ ${offlineAgents}`}
          prefix={<ThunderboltOutlined />}
        />
      </Card>
    </Col>
    <Col xs={12} sm={6}>
      <Card variant="borderless">
        <Statistic
          title={<FieldTips label="活跃冲突" tipId="commandCenter.stat.conflictActive" content="协作冲突：多个 Agent 对同一资源（文件、任务、分支）同时操作且未解决。数值 > 0 时建议先处理再派新任务。" />}
          value={conflictActive}
          valueStyle={{ color: conflictActive > 0 ? '#ff4d4f' : undefined }}
          prefix={conflictActive > 0 ? <WarningOutlined /> : undefined}
        />
      </Card>
    </Col>
    <Col xs={12} sm={6}>
      <Card variant="borderless">
        <Statistic
          title={<FieldTips label="高危安全事件" tipId="commandCenter.stat.criticalEvents" template="{{term:eventLevel}} 这里统计 critical 级、尚未处理的事件。" />}
          value={criticalEvents}
          valueStyle={{ color: criticalEvents > 0 ? '#ff4d4f' : undefined }}
          prefix={<SafetyOutlined />}
        />
      </Card>
    </Col>
  </Row>
)

export default CommandCenterStatsRow
