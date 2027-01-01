/**
 * 自动干活概览卡片。
 *
 * 目的：Agent 列表页上直接回答「开了自动干活，为什么活没干」——
 * 列出启用了自动干活的 Agent、各自手里几个活跃租约、最近一次派发被哪道门
 * 挡下（标签 + 下一步动作），并提示「状态在干但没人持有租约」的孤儿任务。
 */
import { useCallback, useEffect, useState } from 'react'
import { Alert, Badge, Card, Empty, Space, Table, Tag, Tooltip, Typography, message } from 'antd'
import type { FC } from 'react'
import { agentAutoRunApi } from '../../../api/agents'
import type { AutoRunAgentOverview, AutoRunOverview } from '../../../api/agents'
import { Tips } from '../../../components/common/Tips'

const { Text } = Typography

interface AutoRunOverviewCardProps {
  workspaceId: number | null
}

const PRESENCE_CONFIG: Record<string, { status: 'success' | 'default' | 'warning'; text: string }> = {
  online: { status: 'success', text: '在线' },
  offline: { status: 'default', text: '离线' },
  unknown: { status: 'warning', text: '未知' },
}

export const AutoRunOverviewCard: FC<AutoRunOverviewCardProps> = ({ workspaceId }) => {
  const [loading, setLoading] = useState(false)
  const [overview, setOverview] = useState<AutoRunOverview | null>(null)

  const load = useCallback(async () => {
    if (!workspaceId) {
      setOverview(null)
      return
    }
    try {
      setLoading(true)
      setOverview(await agentAutoRunApi.getOverview(workspaceId))
    } catch (error) {
      console.error('Failed to load auto-run overview:', error)
      message.error('加载自动干活概览失败')
    } finally {
      setLoading(false)
    }
  }, [workspaceId])

  useEffect(() => {
    void load()
  }, [load])

  if (!workspaceId) {
    return null
  }

  const agents = overview?.enabled_agents ?? []
  const columnDefs = [
    {
      title: 'Agent',
      dataIndex: 'display_name',
      key: 'name',
      render: (_: unknown, row: AutoRunAgentOverview) => (
        <Space size={6} wrap>
          <Text strong>{row.display_name}</Text>
          {!row.runner_enabled && (
            <Tooltip title="Runner 未启用，平台不会把任务派给该 Agent">
              <Tag color="orange" style={{ borderRadius: 4 }}>Runner 未启用</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: '在线状态',
      dataIndex: 'presence',
      key: 'presence',
      width: 100,
      render: (value: string) => {
        const cfg = PRESENCE_CONFIG[value] ?? PRESENCE_CONFIG.unknown
        return <Badge status={cfg.status} text={cfg.text} />
      },
    },
    {
      title: '活跃租约',
      dataIndex: 'active_leases',
      key: 'active_leases',
      width: 100,
      render: (value: number) =>
        value > 0 ? <Tag color="blue" style={{ borderRadius: 4 }}>正在干 {value} 个</Tag>
          : <Tag style={{ borderRadius: 4 }}>空闲</Tag>,
    },
    {
      title: '最近一次派发阻断',
      dataIndex: 'last_block',
      key: 'last_block',
      render: (block: AutoRunAgentOverview['last_block']) => {
        if (!block) {
          return <Text type="secondary">无（最近没有被挡下）</Text>
        }
        return (
          <Tooltip title={block.hint || ''}>
            <Space direction="vertical" size={0}>
              <Tag color="gold" style={{ borderRadius: 4 }}>{block.gate_label || block.gate || '未知原因'}</Tag>
              {block.hint && <Text type="secondary" style={{ fontSize: 12 }}>{block.hint}</Text>}
            </Space>
          </Tooltip>
        )
      },
    },
  ]

  return (
    <Card
      size="small"
      style={{ marginBottom: 16 }}
      title={(
        <Space size={4}>
          自动干活概览
          <Tips template="列出启用了自动干活的 Agent、它们手里的活跃租约数，以及最近一次派发被哪道门挡下（窗口/预算/容量/离线/额度/意愿）。" />
        </Space>
      )}
      loading={loading}
    >
      {overview ? (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {overview.workspace_last_block && (
            <Alert
              type="warning"
              showIcon
              message={`工作区级阻断：${overview.workspace_last_block.gate_label || overview.workspace_last_block.gate}`}
              description={overview.workspace_last_block.hint}
            />
          )}
          {overview.orphan_todos > 0 && (
            <Alert
              type="error"
              showIcon
              message={`有 ${overview.orphan_todos} 个任务显示进行中，但没有任何 Agent 持有租约`}
              description={(
                <Space direction="vertical" size={2}>
                  <Text type="secondary">
                    通常意味着执行它的运行时崩了或租约过期未被回收。这些任务要等 reclaim 回收后才可能重新被领取。
                  </Text>
                  {(overview.orphan_todo_items ?? []).map((item) => (
                    <Text key={item.task_id} type="secondary" style={{ fontSize: 12 }}>
                      #{item.task_id} {item.title}
                    </Text>
                  ))}
                </Space>
              )}
            />
          )}
          <Table<AutoRunAgentOverview>
            rowKey="agent_id"
            size="small"
            pagination={false}
            dataSource={agents}
            columns={columnDefs}
            locale={{ emptyText: <Empty description="当前工作区没有启用自动干活的 Agent" /> }}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>
            启用 {overview.enabled_agent_count} 个 · 正在干活 {overview.active_agent_count} 个 ·
            孤儿任务 {overview.orphan_todos} 个
          </Text>
        </Space>
      ) : (
        <Empty description="暂无数据" />
      )}
    </Card>
  )
}
