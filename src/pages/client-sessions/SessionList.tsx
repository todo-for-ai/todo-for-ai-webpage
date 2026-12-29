import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Button, Card, Empty, Input, List, Segmented, Space, Tag, Typography } from 'antd'
import { LaptopOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import type { ClientSession } from '../../api/clientSessions'
import {
  clientLabel,
  formatCost,
  formatTime,
  formatTokens,
  isTerminalState,
  stateMeta,
} from './format'
import { Tips } from '../../components/common'

const { Text, Title } = Typography

interface Props {
  sessions: ClientSession[]
  summary: Record<string, number>
  selectedKey: string
  loading: boolean
  error: string
  onSelect: (key: string) => void
  onRefresh: () => void
}

const SessionList: React.FC<Props> = ({
  sessions, summary, selectedKey, loading, error, onSelect, onRefresh,
}) => {
  const [filter, setFilter] = useState('all')
  const [keyword, setKeyword] = useState('')

  const visible = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return sessions.filter((s) => {
      if (filter === 'active' && isTerminalState(s.effective_state)) return false
      if (filter === 'ended' && !isTerminalState(s.effective_state)) return false
      if (!kw) return true
      return [s.title, s.cwd, s.session_key, s.model]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(kw))
    })
  }, [sessions, filter, keyword])

  const activeCount = sessions.filter((s) => !isTerminalState(s.effective_state)).length

  return (
    <Card
      variant="borderless"
      style={{ borderRadius: 8 }}
      title={
        <Space>
          <LaptopOutlined style={{ color: '#1677ff' }} />
          <Title level={5} style={{ margin: 0 }}>会话列表</Title>
          <Badge count={sessions.length} showZero color="#1677ff" overflowCount={999} />
        </Space>
      }
      extra={
        <Button size="small" icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          刷新
        </Button>
      }
    >
      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        {error ? (
          <Alert type="error" showIcon message="会话数据加载失败" description={error} />
        ) : null}
        <Space wrap size={[4, 4]}>
          <Tips tipId="clientSessions.activeCount" template="{{term:agentSession}} 这里统计仍在线的会话数；按状态汇总的标签显示各状态的会话数。">
            <Tag color="blue">活跃 {activeCount}</Tag>
          </Tips>
          {Object.entries(summary || {}).map(([state, count]) => {
            const meta = stateMeta(state)
            return count > 0 ? (
              <Tag key={state} color={meta.color}>{meta.label} {count}</Tag>
            ) : null
          })}
        </Space>
        <Input
          allowClear
          size="small"
          prefix={<SearchOutlined />}
          placeholder="搜索标题 / 目录 / session key"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Tips tipId="clientSessions.filterState" template="{{term:agentSession}} 活跃 = 会话进程仍在线可接收消息；已结束 = 进程已退出。">
          <Segmented
            block
            size="small"
            value={filter}
            onChange={(v) => setFilter(String(v))}
            options={[
              { value: 'all', label: `全部 ${sessions.length}` },
              { value: 'active', label: `活跃 ${activeCount}` },
              { value: 'ended', label: `已结束 ${sessions.length - activeCount}` },
            ]}
          />
        </Tips>
        {!loading && visible.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              sessions.length === 0
                ? '暂无 Claude Code 会话。在本机执行 scripts/todo4ai-claude-session 启动会话后会出现在这里。'
                : '没有匹配的会话'
            }
          />
        ) : (
          <List
            loading={loading && sessions.length === 0}
            dataSource={visible}
            style={{ maxHeight: 620, overflowY: 'auto' }}
            renderItem={(s) => {
              const eff = s.effective_state || s.state
              const meta = stateMeta(eff)
              const selected = s.session_key === selectedKey
              const over = s.budget?.exceeded
              return (
                <List.Item
                  key={s.session_key}
                  onClick={() => onSelect(s.session_key)}
                  style={{
                    cursor: 'pointer',
                    padding: '10px 10px',
                    marginBottom: 6,
                    borderRadius: 6,
                    border: selected ? '1px solid #1677ff' : '1px solid #f0f0f0',
                    background: selected ? '#e6f4ff' : undefined,
                  }}
                >
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                      <Text strong ellipsis style={{ maxWidth: 180 }} title={s.title || s.session_key}>
                        {s.title || `会话 ${s.session_key.slice(0, 8)}`}
                      </Text>
                      <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>{meta.label}</Tag>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }} ellipsis title={s.cwd || ''}>
                      {s.cwd || s.session_key.slice(0, 18)}
                    </Text>
                    <Space size={8} wrap>
                      <Tag color="blue" style={{ fontSize: 11 }}>{clientLabel(s.client)}</Tag>
                      {s.task_id ? (
                        <Link
                          to={`/todo-for-ai/pages/tasks/${s.task_id}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ fontSize: 12 }}
                        >
                          任务 #{s.task_id}
                        </Link>
                      ) : null}
                      <Text style={{ fontSize: 12 }}>Token {formatTokens(s.budget?.used_tokens || 0)}</Text>
                      <Text style={{ fontSize: 12 }}>费用 {formatCost(s.budget?.used_cost_usd || 0)}</Text>
                      {s.model ? <Tag style={{ fontSize: 11 }}>{s.model}</Tag> : null}
                      {over ? <Tag color="red" style={{ fontSize: 11 }}>预算超限</Tag> : null}
                    </Space>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      心跳 {formatTime(s.last_heartbeat_at)}
                    </Text>
                  </Space>
                </List.Item>
              )
            }}
          />
        )}
      </Space>
    </Card>
  )
}

export default SessionList
