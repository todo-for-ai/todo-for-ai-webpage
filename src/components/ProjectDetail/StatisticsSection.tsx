import React from 'react'
import { Row, Col, Card, Statistic } from 'antd'
import {
  CheckSquareOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined
} from '@ant-design/icons'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import { FieldTips } from '../common'

interface ProjectStats {
  total_tasks: number
  todo_tasks: number
  in_progress_tasks: number
  done_tasks: number
  context_rules_count: number
}

interface StatisticsSectionProps {
  stats: ProjectStats
}

export const StatisticsSection: React.FC<StatisticsSectionProps> = ({ stats }) => {
  const { tp } = usePageTranslation('projectDetail')

  return (
    <Row gutter={[8, 8]} style={{ marginBottom: '12px' }}>
      <Col xs={24} sm={12} md={6}>
        <Card style={{ padding: '8px 12px' }} bodyStyle={{ padding: '8px' }}>
          <Statistic
            title={<FieldTips label={tp('overview.stats.totalTasks')} tipId="projectDetail.stats.totalTasks" template="{{term:task}} 项目下所有任务的总数（含已完成）。" />}
            value={stats.total_tasks}
            prefix={<CheckSquareOutlined style={{ fontSize: '14px' }} />}
            valueStyle={{ color: 'var(--mario-green, #349439)', fontSize: '18px' }}
            style={{ textAlign: 'center' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card style={{ padding: '8px 12px' }} bodyStyle={{ padding: '8px' }}>
          <Statistic
            title={<FieldTips label={tp('overview.stats.todoTasks')} tipId="projectDetail.stats.todoTasks" content="待办任务：还没开始、等待领取的任务数。" />}
            value={stats.todo_tasks}
            prefix={<ClockCircleOutlined style={{ fontSize: '14px' }} />}
            valueStyle={{ color: '#faad14', fontSize: '18px' }}
            style={{ textAlign: 'center' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card style={{ padding: '8px 12px' }} bodyStyle={{ padding: '8px' }}>
          <Statistic
            title={<FieldTips label={tp('overview.stats.inProgressTasks')} tipId="projectDetail.stats.inProgressTasks" content="进行中：被领取或 Agent 正在执行的任务数。" />}
            value={stats.in_progress_tasks}
            prefix={<ClockCircleOutlined style={{ fontSize: '14px' }} />}
            valueStyle={{ color: 'var(--mario-green, #349439)', fontSize: '18px' }}
            style={{ textAlign: 'center' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card style={{ padding: '8px 12px' }} bodyStyle={{ padding: '8px' }}>
          <Statistic
            title={<FieldTips label={tp('overview.stats.doneTasks')} tipId="projectDetail.stats.doneTasks" content="已完成：产出确认无误、任务已关闭的数量。" />}
            value={stats.done_tasks}
            prefix={<CheckCircleOutlined style={{ fontSize: '14px' }} />}
            valueStyle={{ color: '#52c41a', fontSize: '18px' }}
            style={{ textAlign: 'center' }}
          />
        </Card>
      </Col>
    </Row>
  )
}
