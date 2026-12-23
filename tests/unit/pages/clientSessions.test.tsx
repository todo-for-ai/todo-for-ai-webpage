import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { clientSessionsApi } = vi.hoisted(() => ({
  clientSessionsApi: {
    list: vi.fn(),
    get: vi.fn(),
    listEvents: vi.fn(),
    listCommands: vi.fn(),
    sendMessage: vi.fn(),
    interrupt: vi.fn(),
    stop: vi.fn(),
    resume: vi.fn(),
    updateBudget: vi.fn(),
  },
}))

vi.mock('../../../src/api/clientSessions', () => ({ clientSessionsApi }))

import ClientSessions from '../../../src/pages/ClientSessions'

const BUDGET = {
  time_budget_seconds: 3600,
  token_budget: 100000,
  cost_budget_usd: 1,
  used_seconds: 60,
  used_tokens: 2000,
  used_cost_usd: 0.1,
  remaining_seconds: 3540,
  remaining_tokens: 98000,
  remaining_cost_usd: 0.9,
  time_exceeded: false,
  token_exceeded: false,
  cost_exceeded: false,
  exceeded: false,
  has_budget: true,
  policy: 'pause',
}

const SESSION = {
  id: 1,
  session_key: 'cc-abc',
  client: 'claude_code',
  task_id: 12,
  project_id: null,
  title: '修登录 bug',
  cwd: '/repo/demo',
  pid: 123,
  model: 'claude-x',
  parent_session_key: 'cc-parent',
  state: 'running',
  effective_state: 'running',
  progress_percent: 55,
  progress_note: '调用工具 Edit',
  metadata: {
    host: 'host-a',
    process_managed: true,
    exit_code: 0,
    duration_ms: 1500,
    num_turns: 3,
    usage: { total_tokens: 2000, cost_usd: 0.1 },
  },
  budget: BUDGET,
  started_at: '2026-12-23T10:00:00',
  last_heartbeat_at: '2026-12-23T10:01:00',
  ended_at: null,
  created_at: '2026-12-23T10:00:00',
  updated_at: '2026-12-23T10:01:00',
}

const EVENT = {
  id: 7,
  session_key: 'cc-abc',
  kind: 'tool_use',
  message: '调用工具 Edit',
  percent: 55,
  state: 'running',
  tool_name: 'Edit',
  tool_input: { file_path: 'a.py' },
  usage: null,
  created_at: '2026-12-23T10:01:00',
}

function mockList(items = [SESSION]) {
  clientSessionsApi.list.mockResolvedValue({
    items,
    total: items.length,
    offset: 0,
    limit: 100,
    summary: { running: items.length },
    stale_seconds: 90,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockList()
  clientSessionsApi.get.mockResolvedValue(SESSION)
  clientSessionsApi.listEvents.mockResolvedValue({
    items: [EVENT],
    last_id: EVENT.id,
    has_more: false,
  })
  clientSessionsApi.listCommands.mockResolvedValue({
    items: [],
    last_id: 0,
    has_more: false,
  })
})

function renderPage() {
  return render(
    <MemoryRouter>
      <ClientSessions />
    </MemoryRouter>,
  )
}

describe('ClientSessions 会话看板', () => {
  it('渲染会话列表、客户端标签、任务链接与事件时间线', async () => {
    renderPage()
    await waitFor(() => expect(clientSessionsApi.list).toHaveBeenCalled())
    expect(await screen.findByText('修登录 bug')).toBeInTheDocument()
    expect(screen.getAllByText('Claude Code').length).toBeGreaterThan(0)
    expect(screen.getAllByText('运行中').length).toBeGreaterThan(0)
    expect(screen.getAllByText('任务 #12').length).toBeGreaterThan(0)
    expect((await screen.findAllByText('调用工具 Edit')).length).toBeGreaterThan(0)
    expect(screen.getByText('工具调用')).toBeInTheDocument()
  })

  it('自动加载选中会话详情并展示进程与退出元数据', async () => {
    renderPage()
    await waitFor(() => expect(clientSessionsApi.get).toHaveBeenCalledWith('cc-abc', 50))
    expect(await screen.findByText('进度事件')).toBeInTheDocument()
    expect(screen.getAllByText('/repo/demo').length).toBeGreaterThan(0)
    expect(screen.getByText('PID 123 · 主机 host-a · 托管进程')).toBeInTheDocument()
    expect(screen.getByText('父会话')).toBeInTheDocument()
    expect(screen.getByText('cc-parent')).toBeInTheDocument()
    expect(screen.getByText('退出码')).toBeInTheDocument()
    expect(screen.getByText('1.5 秒')).toBeInTheDocument()
    expect(screen.getByText('轮次')).toBeInTheDocument()
    expect(screen.getByText('用量')).toBeInTheDocument()
  })

  it('空列表展示引导文案', async () => {
    mockList([])
    renderPage()
    expect(await screen.findByText(/暂无 Claude Code 会话/)).toBeInTheDocument()
  })

  it('列表加载失败展示错误提示', async () => {
    clientSessionsApi.list.mockRejectedValue(new Error('boom'))
    renderPage()
    expect(await screen.findByText('会话数据加载失败')).toBeInTheDocument()
    expect(screen.getByText('boom')).toBeInTheDocument()
  })
})
