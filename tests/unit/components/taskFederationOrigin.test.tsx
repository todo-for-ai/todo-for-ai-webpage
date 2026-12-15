/**
 * 任务详情信息区：跨站来源横幅。
 *
 * 跨站任务（标签 ['federation', <delegation_id>, 'fed:<站点>']）此前只表现为
 * 一个普通标签，用户无法判断这条任务是从别的实例派来的。
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TaskDetailContent } from '../../../src/pages/components/TaskDetail/TaskDetailContent'

vi.mock('../../../src/api/tasks', () => ({
  tasksApi: { getSubtasks: vi.fn().mockResolvedValue([]), createTask: vi.fn() },
}))
vi.mock('../../../src/api/agents', () => ({
  agentsApi: { getSharedContext: vi.fn().mockResolvedValue([]) },
}))
vi.mock('../../../src/components/MarkdownEditor', () => ({ MarkdownEditor: () => null }))
vi.mock('../../../src/components/Task/SubtaskTree', () => ({ default: () => null }))
vi.mock('../../../src/pages/components/TaskDetail/TaskCollaborationTimeline', () => ({ TaskCollaborationTimeline: () => null }))
vi.mock('../../../src/pages/components/TaskDetail/AgentTerminal', () => ({ AgentTerminal: () => null }))

const tp = (key: string) => key
const renderInfo = (task: any) => render(
  <TaskDetailContent task={task} customButtons={[]}
    handleCreateFromTask={() => {}} handleCreateTask={() => {}}
    handleCopyTask={() => {}} tp={tp} />,
)

const baseTask = {
  id: 1, project_id: 1, title: '跨站任务', content: '', status: 'todo',
  priority: 'medium', completion_rate: 0, tags: [], created_at: '',
  updated_at: '', created_by: '', is_ai_task: true,
} as any

describe('TaskDetailContent federation origin', () => {
  it('shows no banner for a local task', () => {
    renderInfo({ ...baseTask, tags: ['backend'] })
    expect(screen.queryByText('该任务由其他站点派发')).toBeNull()
  })

  it('shows the origin site and delegation id for a federated task', () => {
    renderInfo({ ...baseTask, tags: ['federation', 'fed_abc123', 'fed:site_peer'] })
    expect(screen.getByText('该任务由其他站点派发')).toBeTruthy()
    expect(screen.getByText(/来源站点：site_peer/)).toBeTruthy()
    // 同时出现在横幅与原始标签中，用 getAllByText
    expect(screen.getAllByText(/fed_abc123/).length).toBeGreaterThan(0)
  })

  it('tolerates a federated task with no recorded origin site', () => {
    renderInfo({ ...baseTask, tags: ['federation', 'fed_xyz'] })
    expect(screen.getByText('该任务由其他站点派发')).toBeTruthy()
    expect(screen.getByText(/未记录/)).toBeTruthy()
  })
})
