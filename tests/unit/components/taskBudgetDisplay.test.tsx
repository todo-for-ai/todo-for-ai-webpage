/**
 * 任务级预算前端回归（真实产品路径）。
 *
 * 注意：TaskDetail 页面渲染的是 `pages/components/TaskDetail/TaskDetailContent`，
 * 不是 components/TaskDetail/TaskInfoSection（后者未挂载）。因此预算展示
 * 必须在这里测，否则测的是永远不会出现在页面上的死代码。
 *
 * 覆盖：无预算不渲染 / 目标额度与策略 / 已用与剩余 / 超支标记。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('../../../src/api/tasks', () => ({
  tasksApi: {
    getSubtasks: vi.fn().mockResolvedValue([]),
    createTask: vi.fn(),
  },
}))
vi.mock('../../../src/api/agents', () => ({
  agentsApi: {
    getSharedContext: vi.fn().mockResolvedValue([]),
  },
}))
vi.mock('../../../src/components/MarkdownEditor', () => ({
  MarkdownEditor: () => null,
}))
vi.mock('../../../src/components/Task/SubtaskTree', () => ({
  default: () => null,
}))
vi.mock('../../../src/pages/components/TaskDetail/TaskCollaborationTimeline', () => ({
  TaskCollaborationTimeline: () => null,
}))
vi.mock('../../../src/pages/components/TaskDetail/AgentTerminal', () => ({
  AgentTerminal: () => null,
}))

import { TaskDetailContent } from '../../../src/pages/components/TaskDetail/TaskDetailContent'

const baseTask = {
  id: 1, project_id: 1, title: '任务', content: '', status: 'todo',
  priority: 'medium', tags: [], created_at: '2026-12-14T00:00:00Z',
  updated_at: '2026-12-14T00:00:00Z', created_by: '', is_ai_task: true,
} as any

const tp = (key: string) => key

const renderContent = (task: any) =>
  render(
    <TaskDetailContent
      task={task}
      customButtons={[]}
      handleCreateFromTask={() => {}}
      handleCreateTask={() => {}}
      handleCopyTask={() => {}}
      tp={tp}
    />,
  )

describe('TaskDetailContent budget', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders no budget row when unset', () => {
    renderContent(baseTask)
    expect(screen.queryByText('任务预算')).toBeNull()
  })

  it('shows target tokens, minutes and overrun policy', () => {
    renderContent({
      ...baseTask, token_budget: 50000, time_budget_seconds: 1800,
      budget_policy: { on_overrun: 'stop', note: '先做核心' },
    })
    expect(screen.getByText('任务预算')).toBeTruthy()
    expect(screen.getByText(/Token ≈ 50,000/)).toBeTruthy()
    expect(screen.getByText(/时长 ≈ 30 分钟/)).toBeTruthy()
    expect(screen.getByText('到上限即停')).toBeTruthy()
    expect(screen.getByText('先做核心')).toBeTruthy()
  })

  it('shows used and remaining from budget_status', () => {
    renderContent({
      ...baseTask, token_budget: 10000,
      budget_status: {
        has_budget: true, token_budget: 10000, time_budget_seconds: 600,
        used: { tokens: 4000, seconds: 120 },
        remaining: { tokens: 6000, seconds: 480 },
        overrun: false, overrun_tokens: 0, overrun_seconds: 0,
      },
    })
    expect(screen.getByText(/已用 4,000 tokens/)).toBeTruthy()
    expect(screen.getByText(/剩余 6,000/)).toBeTruthy()
  })

  it('flags overrun with the overrun amount', () => {
    renderContent({
      ...baseTask, token_budget: 10000,
      budget_status: {
        has_budget: true, token_budget: 10000, time_budget_seconds: null,
        used: { tokens: 14000, seconds: 900 },
        remaining: { tokens: 0, seconds: null },
        overrun: true, overrun_tokens: 4000, overrun_seconds: 0,
      },
    })
    expect(screen.getByText(/已超支/)).toBeTruthy()
    expect(screen.getByText(/\+4,000/)).toBeTruthy()
  })
})
