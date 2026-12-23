import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { clientSessionsApi } = vi.hoisted(() => ({
  clientSessionsApi: {
    list: vi.fn(),
    detail: vi.fn(),
    clients: vi.fn(async () => ({
      items: [
        {
          key: 'claude_code',
          display_name: 'Claude Code',
          aliases: ['claude'],
          base_command: 'claude',
          capabilities: {},
          session_count: 1,
        },
      ],
    })),
  },
}))

vi.mock('../../../src/api/clientSessions', () => ({ clientSessionsApi }))

import ClientSessions from '../../../src/pages/ClientSessions'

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
  parent_session_key: null,
  state: 'running',
  effective_state: 'running',
  progress_percent: 55,
  progress_note: '调用工具 Edit',
  metadata: { host: 'dev-box', process_managed: true },
  started_at: '2026-12-23T10:00:00',
  last_heartbeat_at: '2026-12-23T10:01:00',
  ended_at: null,
  created_at: '2026-12-23T10:00:00',
  updated_at: '2026-12-23T10:01:00',
}

function mockList() {
  clientSessionsApi.list.mockResolvedValue({
    items: [SESSION],
    total: 1,
    offset: 0,
    limit: 200,
    summary: { running: 1 },
    stale_seconds: 90,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockList()
  clientSessionsApi.detail.mockResolvedValue({
    ...SESSION,
    events: [
      {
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
      },
    ],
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
  it('渲染统计、会话行与进度', async () => {
    renderPage()
    await waitFor(() => expect(clientSessionsApi.list).toHaveBeenCalled())
    expect(await screen.findByText('修登录 bug')).toBeInTheDocument()
    expect(screen.getAllByText('运行中').length).toBeGreaterThan(0)
    expect(screen.getByText('调用工具 Edit')).toBeInTheDocument()
    expect(screen.getByText('Claude Code')).toBeInTheDocument()
    expect(screen.getByText('任务 #12')).toBeInTheDocument()
  })

  it('点击会话行打开详情抽屉并展示事件', async () => {
    renderPage()
    const row = await screen.findByText('修登录 bug')
    fireEvent.click(row)
    await waitFor(() => expect(clientSessionsApi.detail).toHaveBeenCalledWith('cc-abc'))
    expect(await screen.findByText('进度事件')).toBeInTheDocument()
    expect(await screen.findByText('工具调用')).toBeInTheDocument()
    expect(screen.getByText('/repo/demo')).toBeInTheDocument()
    expect(screen.getByText(/PID 123/)).toBeInTheDocument()
    expect(screen.getByText(/主机 dev-box/)).toBeInTheDocument()
  })

  it('空列表展示引导文案', async () => {
    clientSessionsApi.list.mockResolvedValue({
      items: [],
      total: 0,
      offset: 0,
      limit: 200,
      summary: {},
      stale_seconds: 90,
    })
    renderPage()
    expect(await screen.findByText('还没有会话上报。')).toBeInTheDocument()
  })

  it('列表加载失败展示错误提示', async () => {
    clientSessionsApi.list.mockRejectedValue(new Error('boom'))
    renderPage()
    expect(await screen.findByText('会话数据加载失败')).toBeInTheDocument()
    expect(screen.getByText('boom')).toBeInTheDocument()
  })
})
