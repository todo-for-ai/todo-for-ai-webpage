/**
 * WorkbenchShell —— 首页第一屏的「今天要做的事」工作台。
 *
 * 设计意图：用户打开产品时最先想问的是「现在该干什么」，
 * 而不是「全平台一共跑了多少指标」。这里按**可以做的动作**分桶：
 * 待审核（我做决定）、逾期（我补救）、阻塞（我去解）、AI 执行中（我看着）、
 * 接下来该做——每行都带一键操作，不再要求跳三个页面才能推进一步。
 *
 * 视觉约定（仓库 UI 约束）：
 * - 不使用大圆角（卡片/标签 ≤ 8px）；
 * - 不使用紫色系；状态色只用蓝(信息)/绿(成功)/橙(进行)/红(危险)；
 * - 所有底色取皮肤变量，深色皮肤下自动跟随。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert, Badge, Button, Card, Col, Empty, Progress, Row, Segmented,
  Space, Spin, Tag, Tooltip, Typography, message,
} from 'antd'
import {
  ArrowRightOutlined, CheckCircleOutlined, ClockCircleOutlined,
  ExclamationCircleOutlined, RobotOutlined, ReloadOutlined,
  StopOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import type { Task } from '../../api/tasks'
import { advanceTaskStatus, loadWorkbench, type ActionBuckets } from '../../api/workbench'
import { useCollaborationSSE } from '../../hooks/useCollaborationSSE'
import { TermText } from '../../components/common'
import './workbench-shell.css'

const { Text, Title } = Typography

type BucketKey = 'review' | 'overdue' | 'blocked' | 'aiRunning' | 'todo'

interface BucketMeta {
  key: BucketKey
  title: string
  hint: string
  color: string
  icon: React.ReactNode
}

const BUCKETS: BucketMeta[] = [
  { key: 'review', title: '等我审核', hint: 'Agent 已交付，等你看证据拍板', color: '#1677ff',
    icon: <CheckCircleOutlined /> },
  { key: 'overdue', title: '已逾期', hint: '过了截止时间，需要补一个决定', color: '#ff4d4f',
    icon: <ExclamationCircleOutlined /> },
  { key: 'blocked', title: '被阻塞', hint: '有人在等外部条件解除', color: '#fa8c16',
    icon: <StopOutlined /> },
  { key: 'aiRunning', title: 'Agent 进行中', hint: '交给 Agent 在执行，通常不用你动手', color: '#13c2c2',  // tips-coverage-ignore: 看板分组标题，已带 hint 字段说明
    icon: <RobotOutlined /> },
  { key: 'todo', title: '接下来该做', hint: '按截止时间与优先级排好序', color: '#52c41a',
    icon: <ClockCircleOutlined /> },
]

const PRIORITY_TAG: Record<string, { color: string; label: string }> = {
  urgent: { color: 'red', label: '紧急' },
  high: { color: 'volcano', label: '高' },
  medium: { color: 'blue', label: '中' },
  low: { color: 'default', label: '低' },
}

const STATUS_LABEL: Record<string, string> = {
  todo: '待办', in_progress: '进行中', review: '待审核',
  blocked: '阻塞', done: '已完成', cancelled: '已取消',
}

function dueText(task: Task): { text: string; danger: boolean } | null {
  if (!task.due_date) return null
  const today = new Date().toISOString().slice(0, 10)
  const due = task.due_date.slice(0, 10)
  if (due < today) {
    const days = Math.round((new Date(today).getTime() - new Date(due).getTime()) / 86400000)
    return { text: `逾期 ${days} 天`, danger: true }
  }
  if (due === today) return { text: '今天到期', danger: true }
  return { text: due, danger: false }
}

function projectDot(color?: string) {
  return (
    <span style={{
      display: 'inline-block', width: 6, height: 6, borderRadius: 3,
      background: color || 'var(--mario-blue)', marginRight: 6, verticalAlign: 'middle',
    }} />
  )
}

export default function WorkbenchShell() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [buckets, setBuckets] = useState<ActionBuckets | null>(null)
  const [dueToday, setDueToday] = useState(0)
  const [activity, setActivity] = useState<{ total: number; activeDays: number; streak: number } | null>(null)
  const [failures, setFailures] = useState<string[]>([])
  const [focus, setFocus] = useState<'action' | 'watch' | 'all'>('action')

  // 在途锁 + 排队刷新 + 卸载守卫：开发模式 StrictMode 会把 effect 跑两遍，首轮
  // 不排队（否则会双发）；生产下连点刷新/SSE 连发时若已有请求在途，则合并为
  // 一次待执行刷新，保证不并发打接口也不丢最后一次更新。
  const inFlight = useRef(false)
  const unmounted = useRef(false)
  const pendingRefresh = useRef<{ silent: boolean } | null>(null)
  const loadRef = useRef<(silent?: boolean, coalesce?: boolean) => void>(() => {})

  const load = useCallback(async (silent = false, coalesce = true) => {
    if (inFlight.current) {
      if (coalesce) {
        pendingRefresh.current = pendingRefresh.current
          ? { silent: pendingRefresh.current.silent && silent }
          : { silent }
      }
      return
    }
    inFlight.current = true
    if (!silent) setLoading(true)
    try {
      const snap = await loadWorkbench()
      if (unmounted.current) return
      setBuckets(snap.buckets)
      setDueToday(snap.dueToday)
      setActivity(snap.activity)
      setFailures(snap.failures)
    } catch (e) {
      if (!unmounted.current) message.error((e as Error)?.message || '工作台加载失败')
    } finally {
      inFlight.current = false
      if (!silent && !unmounted.current) setLoading(false)
      if (!unmounted.current) {
        const pending = pendingRefresh.current
        pendingRefresh.current = null
        if (pending) loadRef.current(pending.silent)
      }
    }
  }, [])
  loadRef.current = load

  // SSE 事件通常成簇到达（一次状态流转会同时推多个任务/步骤事件），
  // 250ms 去抖合并成一轮刷新。
  const sseRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    unmounted.current = false
    load(false, false)
    return () => {
      unmounted.current = true
      pendingRefresh.current = null
      if (sseRefreshTimer.current) {
        clearTimeout(sseRefreshTimer.current)
        sseRefreshTimer.current = null
      }
    }
  }, [load])

  // 任务状态变化（人工或 Agent 提交）→ 静默刷新，工作台自己保持最新
  useCollaborationSSE({
    onEvent: (ev) => {
      if (ev.event_type?.startsWith('task') || ev.event_type?.startsWith('workflow_step')) {
        if (sseRefreshTimer.current) clearTimeout(sseRefreshTimer.current)
        sseRefreshTimer.current = setTimeout(() => {
          sseRefreshTimer.current = null
          load(true)
        }, 250)
      }
    },
  })

  const move = async (task: Task, status: Task['status']) => {
    try {
      await advanceTaskStatus(task.id, status)
      message.success(`「${task.title}」→ ${STATUS_LABEL[status] || status}`)
      load(true)
    } catch (e) {
      message.error((e as Error)?.message || '更新失败')
    }
  }

  const visibleBuckets = useMemo(() => {
    if (!buckets) return []
    if (focus === 'all') return BUCKETS
    if (focus === 'watch') return BUCKETS.filter(b => b.key === 'aiRunning' || b.key === 'todo')
    return BUCKETS.filter(b => b.key !== 'todo')
  }, [buckets, focus])

  const counts = useMemo(() => {
    const c: Record<BucketKey, number> = {
      review: 0, overdue: 0, blocked: 0, aiRunning: 0, todo: 0,
    }
    if (!buckets) return c
    return { ...c, ...Object.fromEntries(BUCKETS.map(b => [b.key, buckets[b.key].length])) } as Record<BucketKey, number>
  }, [buckets])

  const actionCount = counts.review + counts.overdue + counts.blocked
  const totalOpen = actionCount + counts.aiRunning + counts.todo
  const doneToday = buckets?.doneToday.length || 0

  const renderRow = (task: Task, meta: BucketMeta) => {
    const due = dueText(task)
    const priority = PRIORITY_TAG[task.priority] || PRIORITY_TAG.medium
    return (
      <div
        key={task.id}
        className="wb-row"
        onClick={() => navigate(`/todo-for-ai/pages/tasks/${task.id}`)}
      >
        <div className="wb-row-main">
          <Text ellipsis className="wb-row-title">{task.title}</Text>
          <Space size={4} wrap>
            {projectDot(task.project?.color)}
            <Text type="secondary" style={{ fontSize: 12 }}>{task.project?.name || `项目 #${task.project_id}`}</Text>
            <Tag color={priority.color} style={{ borderRadius: 4, marginInlineEnd: 0 }}>
              {priority.label}
            </Tag>
            {due && (
              <Text type={due.danger ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
                {due.text}
              </Text>
            )}
          </Space>
        </div>
        <div className="wb-row-actions" onClick={e => e.stopPropagation()}>
          {meta.key === 'review' && (
            <>
              <Tooltip title="通过并完成">
                <Button size="small" type="primary" ghost icon={<CheckCircleOutlined />}
                  onClick={() => move(task, 'done')} aria-label="审核通过" />
              </Tooltip>
              <Tooltip title="打回继续做">
                <Button size="small" icon={<ReloadOutlined />}
                  onClick={() => move(task, 'in_progress')} aria-label="打回" />
              </Tooltip>
            </>
          )}
          {(meta.key === 'todo' || meta.key === 'overdue') && (
            <Tooltip title="标记进行中">
              <Button size="small" type="primary" ghost icon={<ThunderboltOutlined />}
                onClick={() => move(task, 'in_progress')} aria-label="开始" />
            </Tooltip>
          )}
          {meta.key === 'blocked' && (
            <Tooltip title="解除阻塞，恢复到待办">
              <Button size="small" icon={<ArrowRightOutlined />}
                onClick={() => move(task, 'todo')} aria-label="解除阻塞" />
            </Tooltip>
          )}
          {meta.key === 'aiRunning' && (
            <Tag color="cyan" style={{ borderRadius: 4 }}>Agent 执行中</Tag>
          )}
          <span className="wb-row-arrow">→</span>
        </div>
      </div>
    )
  }

  const renderBucket = (meta: BucketMeta) => {
    const items = buckets ? buckets[meta.key] : []
    if (!items.length) return null
    return (
      <Card
        key={meta.key}
        size="small"
        className="wb-card"
        title={
          <Space size={8}>
            <span style={{ color: meta.color }}>{meta.icon}</span>
            <Text strong>{meta.title}</Text>
            <Badge count={items.length} style={{ backgroundColor: meta.color }} overflowCount={99} />
          </Space>
        }
        extra={<Text type="secondary" style={{ fontSize: 12 }}>{meta.hint}</Text>}
      >
        {items.slice(0, 6).map(t => renderRow(t, meta))}
        {items.length > 6 && (
          <Button type="link" size="small" onClick={() => navigate('/todo-for-ai/pages/kanban')}>
            还有 {items.length - 6} 项在项目里 →
          </Button>
        )}
      </Card>
    )
  }

  const emptyAll = buckets && totalOpen === 0 && doneToday === 0

  return (
    <div className="workbench-shell">
      <div className="wb-hero">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {actionCount > 0
              ? `今天有 ${actionCount} 件事需要你拍板`
              : totalOpen > 0
                ? `没有需要你拍板的事，${counts.aiRunning} 个任务在执行`
                : '今天很清爽'}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            共 {totalOpen} 个未完成 · {dueToday} 个今天到期 · 今日完成 {doneToday} 个
            {activity ? ` · 连续活跃 ${activity.streak} 天` : ''}
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={focus}
            onChange={(v) => setFocus(v as any)}
            options={[
              { label: '待我处理', value: 'action' },
              { label: '在跑', value: 'watch' },
              { label: '全部', value: 'all' },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={() => load()} loading={loading}>刷新</Button>
          <Button type="primary" onClick={() => navigate('/todo-for-ai/pages/tasks/create')}>新建任务</Button>
        </Space>
      </div>

      {failures.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="部分数据没能加载"
          description={failures.join('；')}
        />
      )}

      <Spin spinning={loading}>
        {emptyAll ? (
          <Card size="small" className="wb-card">
            <Empty
              description={
                <Space direction="vertical">
                  <Text><TermText text="还没有任务。先把想做的事写下来，Agent 会接手执行。" only={['agent']} /></Text>
                  <Button type="primary" onClick={() => navigate('/todo-for-ai/pages/tasks/create')}>
                    创建第一个任务
                  </Button>
                </Space>
              }
            />
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {visibleBuckets.map(meta => (
              <Col xs={24} lg={12} xl={8} key={meta.key}>
                {renderBucket(meta)}
              </Col>
            ))}
            {visibleBuckets.every(meta => !(buckets ? buckets[meta.key].length : 0)) && !emptyAll && (
              <Col span={24}>
                <Card size="small" className="wb-card">
                  <Empty description="这个视图下没有任务，切到「全部」看看" />
                </Card>
              </Col>
            )}
          </Row>
        )}
      </Spin>

      {activity && (
        <Card size="small" className="wb-card wb-activity" style={{ marginTop: 16 }}>
          <Space wrap split={<span style={{ color: 'var(--mario-black)', opacity: 0.25 }}>|</span>}>
            <Text type="secondary">近 30 天活跃</Text>
            <Text strong>{activity.total} 次</Text>
            <Text type="secondary">活跃 {activity.activeDays} 天</Text>
            <Progress
              percent={Math.round((Math.min(activity.activeDays, 30) / 30) * 100)}
              size="small"
              style={{ width: 120, margin: 0 }}
              strokeColor="var(--mario-blue)"
            />
          </Space>
        </Card>
      )}
    </div>
  )
}
