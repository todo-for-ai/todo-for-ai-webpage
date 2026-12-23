import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiClient, dashboardApi, tasksApi } = vi.hoisted(() => ({
  apiClient: { put: vi.fn(async () => ({})) },
  dashboardApi: {
    getStats: vi.fn(async () => ({})),
    getActivitySummary: vi.fn(async () => null),
  },
  tasksApi: {
    getTasks: vi.fn(async () => ({ items: [], pagination: null })),
  },
}))

vi.mock('../../../src/api/client/index.js', () => ({ apiClient }))
vi.mock('../../../src/api/dashboard.js', () => ({ dashboardApi }))
vi.mock('../../../src/api/tasks/index.js', () => ({ tasksApi }))

import { loadWorkbench } from '../../../src/api/workbench'

describe('loadWorkbench', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('只拉行动任务与活跃度，不在工作台重复请求 /dashboard/stats', async () => {
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const stamp = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
    tasksApi.getTasks
      .mockResolvedValueOnce({
        items: [
          { id: 1, title: '待审核', status: 'review', updated_at: '2026-01-02', project_id: 1 },
          { id: 2, title: '重复待审核', status: 'review', updated_at: '2026-01-01', project_id: 1 },
          { id: 1, title: '待审核', status: 'review', updated_at: '2026-01-02', project_id: 1 },
          { id: 3, title: '逾期', status: 'todo', due_date: '2020-01-01', project_id: 1 },
          { id: 4, title: 'AI 进行中', status: 'in_progress', is_ai_task: true, project_id: 1 },
          { id: 5, title: '普通待办', status: 'todo', project_id: 1 },
        ],
        pagination: null,
      })
      .mockResolvedValueOnce({
        items: [{ id: 6, title: '今日完成', status: 'done', completed_at: stamp, project_id: 1 }],
        pagination: null,
      })
    dashboardApi.getActivitySummary.mockResolvedValueOnce({
      stats_30d: { total_activities: 42, active_days: 7 },
      consecutive_active_days: 3,
    })

    const snapshot = await loadWorkbench()

    expect(dashboardApi.getStats).not.toHaveBeenCalled()
    expect(dashboardApi.getActivitySummary).toHaveBeenCalledTimes(1)
    expect(tasksApi.getTasks).toHaveBeenCalledTimes(2)
    expect(snapshot.buckets.review.map(t => t.id)).toEqual([1, 2])
    expect(snapshot.buckets.overdue.map(t => t.id)).toEqual([3])
    expect(snapshot.buckets.aiRunning.map(t => t.id)).toEqual([4])
    expect(snapshot.buckets.todo.map(t => t.id)).toEqual([5])
    expect(snapshot.buckets.doneToday.map(t => t.id)).toEqual([6])
    expect(snapshot.activity).toEqual({ total: 42, activeDays: 7, streak: 3 })
    expect(snapshot.failures).toEqual([])
    expect('stats' in snapshot).toBe(false)
  })
})
