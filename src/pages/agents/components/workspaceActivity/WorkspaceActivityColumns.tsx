/* eslint-disable @typescript-eslint/no-explicit-any */
import { Badge, Space, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { AgentActivityItem } from '../../../../api/agents'
import { activityLevelStatus, formatDateTime } from '../detailTabs/shared'
import { Tips } from '../../../../components/common/Tips'

const { Text } = Typography

type TranslateFn = (key: string, options?: Record<string, any>) => string

interface BuildWorkspaceActivityColumnsParams {
  tp: TranslateFn
  getActivitySourceLabel: (value?: string | null) => string
  getActivityLevelLabel: (value?: string | null) => string
}

export function buildWorkspaceActivityColumns({
  tp,
  getActivitySourceLabel,
  getActivityLevelLabel,
}: BuildWorkspaceActivityColumnsParams): ColumnsType<AgentActivityItem> {
  return [
    {
      title: (
        <Space size={4}>
          {tp('workspaceActivity.agent', { defaultValue: 'Agent' })}
          <Tips template="产生该条活动记录的 Agent。" />
        </Space>
      ),
      key: 'agent',
      width: 220,
      render: (_, row) => (
        <Space direction='vertical' size={2}>
          <span>{row.agent_display_name || row.agent_name || '-'}</span>
          <Text type='secondary'>{row.agent_id ? `#${row.agent_id}` : '-'}</Text>
        </Space>
      ),
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.source', { defaultValue: 'Source' })}
          <Tips template="{{term:activitySource}}" />
        </Space>
      ),
      dataIndex: 'source',
      key: 'source',
      width: 150,
      render: (value) => <Tag>{getActivitySourceLabel(value)}</Tag>,
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.eventType', { defaultValue: 'Event Type' })}
          <Tips template="事件的机器可读类型，例如 task.executed、agent.message 或 approval.requested。" />
        </Space>
      ),
      dataIndex: 'event_type',
      key: 'event_type',
      width: 220,
      render: (value) => <Text code>{value}</Text>,
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.level', { defaultValue: 'Level' })}
          <Tips template="{{term:eventLevel}}" />
        </Space>
      ),
      dataIndex: 'level',
      key: 'level',
      width: 100,
      render: (value) => <Badge status={activityLevelStatus[value] || 'default'} text={getActivityLevelLabel(value)} />,
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.related', { defaultValue: 'Related' })}
          <Tips template="该活动关联的任务、项目、运行批次（Run）或执行尝试（Attempt）编号。" />
        </Space>
      ),
      key: 'related',
      width: 250,
      render: (_, row) => (
        <Space direction='vertical' size={2}>
          {row.task_id ? (
            <Text type='secondary'>
              {`${tp('detail.activity.taskId', { defaultValue: 'Task ID' })}: ${row.task_id}${row.task_title ? ` | ${row.task_title}` : ''}`}
            </Text>
          ) : null}
          {row.project_id ? (
            <Text type='secondary'>
              {`${tp('detail.activity.projectId', { defaultValue: 'Project ID' })}: ${row.project_id}${row.project_name ? ` | ${row.project_name}` : ''}`}
            </Text>
          ) : null}
          {row.run_id ? <Text type='secondary'>{`${tp('detail.activity.runId', { defaultValue: 'Run ID' })}: ${row.run_id}`}</Text> : null}
          {row.attempt_id ? <Text type='secondary'>{`${tp('detail.activity.attemptId', { defaultValue: 'Attempt ID' })}: ${row.attempt_id}`}</Text> : null}
        </Space>
      ),
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.message', { defaultValue: 'Message' })}
          <Tips template="活动摘要消息；如果该活动有风险评分，也会显示在消息下方。" />
        </Space>
      ),
      dataIndex: 'message',
      key: 'message',
      ellipsis: true,
      render: (value, row) => (
        <Space direction='vertical' size={2}>
          <span>{value || '-'}</span>
          {typeof row.risk_score === 'number' ? (
            <Text type='secondary'>{`${tp('detail.activity.riskScore', { defaultValue: 'Risk Score' })}: ${row.risk_score}`}</Text>
          ) : null}
        </Space>
      ),
    },
    {
      title: (
        <Space size={4}>
          {tp('detail.activity.occurredAt', { defaultValue: 'Occurred At' })}
          <Tips template="活动发生的时间。" />
        </Space>
      ),
      dataIndex: 'occurred_at',
      key: 'occurred_at',
      width: 190,
      render: (value) => formatDateTime(value),
    },
  ]
}

export default buildWorkspaceActivityColumns
