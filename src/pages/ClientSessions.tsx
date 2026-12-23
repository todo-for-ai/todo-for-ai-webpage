/**
 * 会话看板（Client Sessions Board）
 *
 * 展示接入平台的每个外部编码客户端会话（Claude Code / Codex / OpenCode …）
 * 的实时进度：状态统计、进度条、最近活动、模型与工作目录。
 * 数据源：GET /client-sessions（5 秒轮询）、GET /client-sessions/:key（详情 + 事件）。
 * 上报方：agent-clients 仓库的 hooks / HttpSessionReporter。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Alert,
  Button,
  Card,
  Drawer,
  Empty,
  Progress,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Timeline,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  ClockCircleOutlined,
  DesktopOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import {
  clientSessionsApi,
  type ClientCatalogItem,
  type ClientSessionDetail,
  type ClientSessionEvent,
  type ClientSessionItem,
  type ClientSessionListData,
} from '../api/clientSessions'

const REFRESH_MS = 5_000

const STATE_META: Record<string, { label: string; color: string; progressStatus?: 'active' | 'success' | 'exception' | 'normal' }> = {
  running: { label: '运行中', color: 'blue', progressStatus: 'active' },
  starting: { label: '启动中', color: 'cyan', progressStatus: 'active' },
  waiting: { label: '等待中', color: 'orange', progressStatus: 'normal' },
  idle: { label: '空闲', color: 'cyan', progressStatus: 'normal' },
  stale: { label: '失联', color: 'default', progressStatus: 'normal' },
  completed: { label: '已完成', color: 'green', progressStatus: 'success' },
  failed: { label: '失败', color: 'red', progressStatus: 'exception' },
  stopped: { label: '已停止', color: 'default', progressStatus: 'normal' },
}

const CLIENT_LABEL: Record<string, string> = {
  claude_code: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  cursor: 'Cursor',
  custom: '自定义',
}

const KIND_LABEL: Record<string, string> = {
  init: '会话启动',
  prompt: '用户指令',
  text: '输出',
  tool_use: '工具调用',
  tool_result: '工具完成',
  result: '结果',
  note: '记录',
}

const STATE_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'running', label: '运行中' },
  { value: 'waiting', label: '等待中' },
  { value: 'idle', label: '空闲' },
  { value: 'stale', label: '失联' },
  { value: 'completed', label: '已完成' },
  { value: 'failed', label: '失败' },
]

function clientLabel(key: string): string {
  return CLIENT_LABEL[key] || key
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleString()
}

function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '-'
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return '-'
  const diff = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (diff < 60) return `${diff} 秒前`
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  return `${Math.floor(diff / 86400)} 天前`
}

function stateMeta(state: string) {
  return STATE_META[state] || { label: state || '未知', color: 'default' as const }
}

function formatDuration(ms: unknown): string {
  const value = typeof ms === 'number' ? ms : Number(ms)
  if (!Number.isFinite(value) || value < 0) return '-'
  if (value < 1000) return `${Math.round(value)} ms`
  const seconds = value / 1000
  if (seconds < 60) return `${seconds.toFixed(1)} 秒`
  return `${Math.floor(seconds / 60)} 分 ${Math.round(seconds % 60)} 秒`
}

function formatUsage(usage: unknown): string | null {
  if (!usage || typeof usage !== 'object') return null
  const data = usage as Record<string, unknown>
  const parts: string[] = []
  if (data.input_tokens !== undefined) parts.push(`输入 ${data.input_tokens}`)
  if (data.output_tokens !== undefined) parts.push(`输出 ${data.output_tokens}`)
  if (data.total_tokens !== undefined) parts.push(`合计 ${data.total_tokens}`)
  if (data.cost_usd !== undefined) parts.push(`$${data.cost_usd}`)
  return parts.length > 0 ? parts.join(' / ') : null
}

function processSummary(detail: ClientSessionDetail): string {
  const meta = detail.metadata || {}
  const parts: string[] = []
  if (detail.pid !== null && detail.pid !== undefined) parts.push(`PID ${detail.pid}`)
  if (typeof meta.host === 'string' && meta.host) parts.push(`主机 ${meta.host}`)
  if (meta.process_managed) parts.push('托管进程')
  return parts.length > 0 ? parts.join(' · ') : '-'
}

function StateTag({ state }: { state: string }) {
  const meta = stateMeta(state)
  return <Tag color={meta.color}>{meta.label}</Tag>
}

function SummaryCell({
  label,
  value,
  color,
}: {
  label: string
  value: number
  color: string
}) {
  return (
    <div
      style={{
        border: '1px solid #f0f0f0',
        borderRadius: 6,
        padding: '10px 14px',
        minWidth: 110,
        background: '#fff',
      }}
    >
      <div style={{ color, fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>
        {value}
      </div>
      <div style={{ color: 'rgba(0,0,0,0.55)', fontSize: 12, marginTop: 2 }}>
        {label}
      </div>
    </div>
  )
}

function eventTimelineItem(event: ClientSessionEvent) {
  const color =
    event.kind === 'tool_use'
      ? 'blue'
      : event.kind === 'tool_result'
        ? 'green'
        : event.kind === 'result'
          ? 'green'
          : event.kind === 'prompt'
            ? 'orange'
            : 'gray'
  return {
    color,
    children: (
      <>
      <Space size={6} wrap>
        <Typography.Text strong style={{ fontSize: 13 }}>
          {KIND_LABEL[event.kind] || event.kind}
        </Typography.Text>
        {event.tool_name && <Tag color="blue">{event.tool_name}</Tag>}
        {event.percent !== null && event.percent !== undefined && (
          <Tag>{event.percent}%</Tag>
        )}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {formatTime(event.created_at)}
        </Typography.Text>
      </Space>
      {event.message && (
        <div
          style={{
            marginTop: 4,
            fontSize: 12,
            color: 'rgba(0,0,0,0.75)',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            maxHeight: 120,
            overflow: 'auto',
          }}
        >
          {event.message}
        </div>
      )}
      </>
    ),
  }
}

function ClientSessions() {
  const [data, setData] = useState<ClientSessionListData | null>(null)
  const [clients, setClients] = useState<ClientCatalogItem[]>([])
  const [stateFilter, setStateFilter] = useState('')
  const [clientFilter, setClientFilter] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [initialLoading, setInitialLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [detail, setDetail] = useState<ClientSessionDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailKey, setDetailKey] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await clientSessionsApi.list({
        state: stateFilter || undefined,
        client: clientFilter || undefined,
        limit: 200,
      })
      setData(result)
      setErrorMsg('')
    } catch (err: any) {
      setErrorMsg(String(err?.message || err || '加载失败'))
    } finally {
      setInitialLoading(false)
    }
  }, [stateFilter, clientFilter])

  const loadDetail = useCallback(async (sessionKey: string) => {
    setDetailKey(sessionKey)
    setDetailLoading(true)
    try {
      setDetail(await clientSessionsApi.detail(sessionKey))
    } catch (err: any) {
      setErrorMsg(String(err?.message || err || '会话详情加载失败'))
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    clientSessionsApi
      .clients()
      .then((res) => setClients(res.items || []))
      .catch(() => setClients([]))
  }, [])

  useEffect(() => {
    if (!autoRefresh) {
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = null
      return
    }
    timerRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, REFRESH_MS)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [autoRefresh, load])

  // 打开详情时随列表刷新一起刷新详情
  useEffect(() => {
    if (detailKey) {
      clientSessionsApi
        .detail(detailKey)
        .then((res) => setDetail(res))
        .catch(() => undefined)
    }
  }, [data, detailKey])

  const summary = data?.summary || {}
  const items = data?.items || []

  const clientOptions = useMemo(() => {
    const seen = new Set<string>([''])
    const options = [{ value: '', label: '全部客户端' }]
    for (const item of items) {
      if (!seen.has(item.client)) {
        seen.add(item.client)
        options.push({ value: item.client, label: clientLabel(item.client) })
      }
    }
    for (const client of clients) {
      if (!seen.has(client.key)) {
        seen.add(client.key)
        options.push({ value: client.key, label: clientLabel(client.key) })
      }
    }
    return options
  }, [items, clients])

  const columns: ColumnsType<ClientSessionItem> = [
    {
      title: '会话',
      key: 'session',
      width: 260,
      render: (_: unknown, row) => (
        <div>
          <Typography.Text strong style={{ fontSize: 13 }}>
            {row.title || row.session_key}
          </Typography.Text>
          <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.45)', wordBreak: 'break-all' }}>
            {row.session_key}
          </div>
          {row.task_id && (
            <Link
              to={`/todo-for-ai/pages/tasks/${row.task_id}`}
              onClick={(e) => e.stopPropagation()}
              style={{ fontSize: 12 }}
            >
              任务 #{row.task_id}
            </Link>
          )}
        </div>
      ),
    },
    {
      title: '客户端',
      dataIndex: 'client',
      key: 'client',
      width: 110,
      render: (client: string) => <Tag color="blue">{clientLabel(client)}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'effective_state',
      key: 'state',
      width: 90,
      render: (state: string) => <StateTag state={state} />,
    },
    {
      title: '进度',
      key: 'progress',
      width: 220,
      render: (_: unknown, row) => {
        const meta = stateMeta(row.effective_state)
        const percent = Math.max(0, Math.min(100, row.progress_percent || 0))
        return (
          <div>
            <Progress
              percent={percent}
              size="small"
              status={meta.progressStatus || 'normal'}
              strokeColor={row.effective_state === 'running' ? '#1677ff' : undefined}
            />
            <div
              style={{
                fontSize: 12,
                color: 'rgba(0,0,0,0.65)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={row.progress_note || ''}
            >
              {row.progress_note || '-'}
            </div>
          </div>
        )
      },
    },
    {
      title: '模型 / 目录',
      key: 'env',
      width: 200,
      render: (_: unknown, row) => (
        <div style={{ fontSize: 12 }}>
          <div>{row.model || '-'}</div>
          <div
            style={{ color: 'rgba(0,0,0,0.45)', wordBreak: 'break-all' }}
            title={row.cwd || ''}
          >
            {row.cwd || '-'}
          </div>
        </div>
      ),
    },
    {
      title: '最近心跳',
      dataIndex: 'last_heartbeat_at',
      key: 'heartbeat',
      width: 110,
      render: (value: string | null) => (
        <Tooltip title={formatTime(value)}>
          <span style={{ fontSize: 12 }}>{formatRelative(value)}</span>
        </Tooltip>
      ),
    },
  ]

  const summaryItems: Array<{ key: string; label: string; color: string }> = [
    { key: 'running', label: '运行中', color: '#1677ff' },
    { key: 'waiting', label: '等待中', color: '#fa8c16' },
    { key: 'idle', label: '空闲', color: '#13c2c2' },
    { key: 'stale', label: '失联', color: '#8c8c8c' },
    { key: 'completed', label: '已完成', color: '#52c41a' },
    { key: 'failed', label: '失败', color: '#ff4d4f' },
  ]
  const totalCount = Object.values(summary).reduce((acc, value) => acc + value, 0)

  return (
    <div style={{ padding: 24, maxWidth: 1280, margin: '0 auto' }}>
      <Space align="center" wrap style={{ marginBottom: 16 }}>
        <DesktopOutlined style={{ fontSize: 22, color: '#1677ff' }} />
        <Typography.Title level={4} style={{ margin: 0 }}>
          会话看板
        </Typography.Title>
        <Button icon={<ReloadOutlined />} size="small" onClick={() => load()}>
          刷新
        </Button>
        <Space size={6}>
          <Switch
            size="small"
            checked={autoRefresh}
            onChange={setAutoRefresh}
            aria-label="自动刷新"
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            每 5 秒自动刷新
          </Typography.Text>
        </Space>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          <ClockCircleOutlined /> 失联阈值 {data?.stale_seconds ?? 90} 秒
        </Typography.Text>
      </Space>

      {errorMsg && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="会话数据加载失败"
          description={errorMsg}
        />
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        {summaryItems.map((item) => (
          <SummaryCell
            key={item.key}
            label={item.label}
            value={summary[item.key] || 0}
            color={item.color}
          />
        ))}
        <SummaryCell label="总计" value={totalCount} color="#1f1f1f" />
      </div>

      <Card size="small" style={{ borderRadius: 8 }}>
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            size="small"
            style={{ width: 130 }}
            value={stateFilter}
            options={STATE_OPTIONS}
            onChange={setStateFilter}
            aria-label="按状态筛选"
          />
          <Select
            size="small"
            style={{ width: 150 }}
            value={clientFilter}
            options={clientOptions}
            onChange={setClientFilter}
            aria-label="按客户端筛选"
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            共 {data?.total ?? 0} 个会话
          </Typography.Text>
        </Space>

        {initialLoading && !data ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin tip="正在加载会话…" />
          </div>
        ) : (
          <Table<ClientSessionItem>
            rowKey="session_key"
            size="small"
            columns={columns}
            dataSource={items}
            pagination={{ pageSize: 50, showSizeChanger: false, hideOnSinglePage: true }}
            scroll={{ x: 1000 }}
            onRow={(row) => ({
              onClick: () => loadDetail(row.session_key),
              style: { cursor: 'pointer' },
            })}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div style={{ fontSize: 13, lineHeight: 1.8 }}>
                      <div>还没有会话上报。</div>
                      <div style={{ color: 'rgba(0,0,0,0.45)' }}>
                        在 Claude Code 配置 todo-for-ai MCP 与 hooks（python3 -m
                        agent_clients.hooks.claude_code），会话启动后会自动出现在这里。
                      </div>
                    </div>
                  }
                />
              ),
            }}
          />
        )}
      </Card>

      <Drawer
        title={detail?.title || detail?.session_key || '会话详情'}
        open={detailKey !== null}
        width={560}
        onClose={() => {
          setDetailKey(null)
          setDetail(null)
        }}
      >
        {detailLoading && !detail ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin />
          </div>
        ) : detail ? (
          <>
            <Space wrap style={{ marginBottom: 12 }}>
              <StateTag state={detail.effective_state} />
              <Tag color="blue">{clientLabel(detail.client)}</Tag>
              {detail.model && <Tag>{detail.model}</Tag>}
              {detail.task_id && (
                <Link to={`/todo-for-ai/pages/tasks/${detail.task_id}`}>
                  任务 #{detail.task_id}
                </Link>
              )}
            </Space>
            <Progress
              percent={detail.progress_percent || 0}
              status={stateMeta(detail.effective_state).progressStatus}
              style={{ marginBottom: 8 }}
            />
            <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
              {detail.progress_note || '暂无进度说明'}
            </Typography.Paragraph>
            <div style={{ fontSize: 12, lineHeight: 2, marginBottom: 16 }}>
              <div>会话键：{detail.session_key}</div>
              <div>工作目录：{detail.cwd || '-'}</div>
              <div>进程：{processSummary(detail)}</div>
              {detail.parent_session_key && (
                <div>父会话：{detail.parent_session_key}</div>
              )}
              <div>开始时间：{formatTime(detail.started_at)}</div>
              <div>最近心跳：{formatTime(detail.last_heartbeat_at)}</div>
              {detail.ended_at && <div>结束时间：{formatTime(detail.ended_at)}</div>}
              {detail.metadata?.exit_code !== undefined && (
                <div>退出码：{String(detail.metadata.exit_code)}</div>
              )}
              {detail.metadata?.duration_ms !== undefined && (
                <div>耗时：{formatDuration(detail.metadata.duration_ms)}</div>
              )}
              {detail.metadata?.num_turns !== undefined && (
                <div>轮次：{String(detail.metadata.num_turns)}</div>
              )}
              {formatUsage(detail.metadata?.usage) && (
                <div>用量：{formatUsage(detail.metadata?.usage)}</div>
              )}
              {detail.metadata?.timed_out === true && (
                <div>执行超时：是</div>
              )}
            </div>
            <Typography.Title level={5} style={{ marginBottom: 12 }}>
              进度事件
            </Typography.Title>
            {detail.events && detail.events.length > 0 ? (
              <Timeline items={detail.events.map(eventTimelineItem)} />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无事件" />
            )}
          </>
        ) : (
          <Empty description="未找到会话" />
        )}
      </Drawer>
    </div>
  )
}

export default ClientSessions
