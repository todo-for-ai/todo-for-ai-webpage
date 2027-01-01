/**
 * Agent 列表页 · 自动干活概览卡片
 *
 * 覆盖：没有 workspace 时不请求；启用的 Agent 行（租约数/在线状态/Runner 未启用）；
 * 最近一次派发阻断的标签与下一步提示；工作区级阻断告警；孤儿任务告警与明细；
 * 空列表文案；接口失败时的错误提示。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

const { getOverview, message } = vi.hoisted(() => ({
  getOverview: vi.fn(),
  message: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

vi.mock('../../../../src/api/agents', () => ({
  agentAutoRunApi: { getOverview },
}))

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>()
  return { ...actual, message }
})

import { AutoRunOverviewCard } from '../../../../src/pages/agents/components/AutoRunOverviewCard'
import type { AutoRunOverview } from '../../../../src/api/agents'

function makeOverview(overrides: Partial<AutoRunOverview> = {}): AutoRunOverview {
  return {
    workspace_id: 77,
    enabled_agents: [
      {
        agent_id: 12,
        name: 'builder',
        display_name: '构建小工',
        status: 'ACTIVE',
        presence: 'online',
        runner_enabled: true,
        auto_run_enabled: true,
        active_leases: 2,
        allowed_project_ids: [5],
        last_block: null,
      },
      {
        agent_id: 13,
        name: 'reviewer',
        display_name: '审查员',
        status: 'ACTIVE',
        presence: 'offline',
        runner_enabled: false,
        auto_run_enabled: true,
        active_leases: 0,
        allowed_project_ids: [],
        last_block: {
          gate: 'working_window',
          gate_label: '不在工作时间区间',
          hint: '到工作时间区间后会自动恢复领取，无需手动操作',
          detail: {},
          task_id: null,
          project_id: null,
          agent_id: 13,
          occurred_at: '2027-01-02T10:00:00Z',
        },
      },
    ],
    enabled_agent_count: 2,
    active_agent_count: 1,
    orphan_todos: 0,
    orphan_todo_items: [],
    workspace_last_block: null,
    generated_at: '2027-01-02T10:00:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AutoRunOverviewCard', () => {
  it('没有 workspaceId 时不请求接口、不渲染卡片', () => {
    render(<AutoRunOverviewCard workspaceId={null} />)
    expect(getOverview).not.toHaveBeenCalled()
    expect(screen.queryByText('自动干活概览')).toBeNull()
  })

  it('列出启用的 Agent、活跃租约与在线状态，并标出 Runner 未启用', async () => {
    getOverview.mockResolvedValue(makeOverview())
    render(<AutoRunOverviewCard workspaceId={77} />)

    await waitFor(() => expect(getOverview).toHaveBeenCalledWith(77))
    expect(await screen.findByText('构建小工')).toBeTruthy()
    expect(screen.getByText('审查员')).toBeTruthy()
    expect(screen.getByText('正在干 2 个')).toBeTruthy()
    expect(screen.getByText('Runner 未启用')).toBeTruthy()
    expect(screen.getByText(/启用 2 个 · 正在干活 1 个/)).toBeTruthy()
  })

  it('渲染最近一次派发阻断的门标签与下一步提示', async () => {
    getOverview.mockResolvedValue(makeOverview())
    render(<AutoRunOverviewCard workspaceId={77} />)

    expect(await screen.findByText('不在工作时间区间')).toBeTruthy()
    expect(
      screen.getByText('到工作时间区间后会自动恢复领取，无需手动操作'),
    ).toBeTruthy()
    expect(screen.getByText('无（最近没有被挡下）')).toBeTruthy()
  })

  it('孤儿任务时给出错误告警并列出任务', async () => {
    getOverview.mockResolvedValue(makeOverview({
      orphan_todos: 1,
      orphan_todo_items: [{ task_id: 901, title: '修复登录', project_id: 5 }],
    }))
    render(<AutoRunOverviewCard workspaceId={77} />)

    expect(
      await screen.findByText('有 1 个任务显示进行中，但没有任何 Agent 持有租约'),
    ).toBeTruthy()
    expect(screen.getByText('#901 修复登录')).toBeTruthy()
  })

  it('工作区级阻断（没有匹配到具体 Agent）单独告警', async () => {
    getOverview.mockResolvedValue(makeOverview({
      workspace_last_block: {
        gate: 'no_eligible_agent',
        gate_label: '工作区内没有可派发的 Agent',
        hint: '请确认至少有一个 Agent 已启用 Runner 与自动干活',
        detail: {},
        task_id: 902,
        project_id: 5,
        agent_id: null,
        occurred_at: '2027-01-02T10:00:00Z',
      },
    }))
    render(<AutoRunOverviewCard workspaceId={77} />)

    expect(
      await screen.findByText('工作区级阻断：工作区内没有可派发的 Agent'),
    ).toBeTruthy()
    expect(screen.getByText('请确认至少有一个 Agent 已启用 Runner 与自动干活')).toBeTruthy()
  })

  it('没有启用的 Agent 时展示空态', async () => {
    getOverview.mockResolvedValue(makeOverview({
      enabled_agents: [],
      enabled_agent_count: 0,
      active_agent_count: 0,
    }))
    render(<AutoRunOverviewCard workspaceId={77} />)

    expect(
      await screen.findByText('当前工作区没有启用自动干活的 Agent'),
    ).toBeTruthy()
  })

  it('接口失败时提示错误且不抛异常', async () => {
    getOverview.mockRejectedValue(new Error('boom'))
    render(<AutoRunOverviewCard workspaceId={77} />)

    await waitFor(() => expect(message.error).toHaveBeenCalledWith('加载自动干活概览失败'))
    expect(await screen.findByText('暂无数据')).toBeTruthy()
  })
})
