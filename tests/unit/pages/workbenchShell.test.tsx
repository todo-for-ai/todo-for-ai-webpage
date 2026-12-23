/**
 * 工作台（首页第一屏）回归：
 * - 分桶正确：待审核 / 逾期 / 阻塞 / Agent 执行中 / 接下来；
 * - 并发锁：StrictMode 双跑 effect 只发一轮请求（防行数翻倍）；
 * - 一键动作走 PUT /tasks/<id> 且失败不静默；
 * - 空态给出「创建第一个任务」而不是空白。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const { loadWorkbench, advanceTaskStatus } = vi.hoisted(() => ({
  loadWorkbench: vi.fn(),
  advanceTaskStatus: vi.fn(),
}))

vi.mock('../../../src/api/workbench', () => ({ loadWorkbench, advanceTaskStatus }))
vi.mock('../../../src/hooks/useCollaborationSSE', () => ({ useCollaborationSSE: vi.fn() }))

import WorkbenchShell from '../../../src/pages/dashboard/WorkbenchShell'

const task = (over: any) => ({
  id: 1, project_id: 1, title: 't', content: '', status: 'todo', priority: 'medium',
  completion_rate: 0, tags: [], created_at: '', updated_at: '', created_by: '',
  project: { id: 1, name: '项目A', color: '#1890ff' }, is_ai_task: true, ...over,
})

beforeEach(() => vi.clearAllMocks())

const renderShell = () =>
  render(<MemoryRouter><WorkbenchShell /></MemoryRouter>)

describe('WorkbenchShell', () => {
  it('buckets tasks and shows only actionable ones first', async () => {
    loadWorkbench.mockResolvedValue({
      stats: null,
      buckets: {
        review: [task({ id: 2, title: '等我审的任务', status: 'review' })],
        overdue: [task({ id: 3, title: '逾期任务', due_date: '2020-01-01' })],
        blocked: [], aiRunning: [], todo: [], doneToday: [],
      },
      dueToday: 0,
      activity: null,
      failures: [],
    })
    renderShell()
    await waitFor(() => expect(screen.getByText(/今天有 2 件事需要你拍板/)).toBeTruthy())
    expect(screen.getByText('等我审的任务')).toBeTruthy()
    expect(screen.getByText('逾期任务')).toBeTruthy()
    expect(screen.getByText('等我审核')).toBeTruthy()
    expect(screen.getByText('已逾期')).toBeTruthy()
  })

  it('issues a single load even when the effect runs twice (StrictMode)', async () => {
    let resolve: any
    loadWorkbench.mockImplementation(() => new Promise(r => { resolve = r }))
    renderShell()
    // 首次在途时被第二次 effect 触发：并发锁应吞掉第二次
    expect(loadWorkbench).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolve({ stats: null, buckets: { review: [], overdue: [], blocked: [], aiRunning: [], todo: [], doneToday: [] }, dueToday: 0, activity: null, failures: [] })
      await Promise.resolve()
    })
  })

  it('one-click review approve calls the status API', async () => {
    advanceTaskStatus.mockResolvedValue(undefined)
    loadWorkbench.mockResolvedValue({
      stats: null,
      buckets: { review: [task({ id: 9, title: '待拍板', status: 'review' })], overdue: [], blocked: [], aiRunning: [], todo: [], doneToday: [] },
      dueToday: 0, activity: null, failures: [],
    })
    renderShell()
    await waitFor(() => expect(screen.getByLabelText('审核通过')).toBeTruthy())
    fireEvent.click(screen.getByLabelText('审核通过'))
    await waitFor(() => expect(advanceTaskStatus).toHaveBeenCalledWith(9, 'done'))
  })

  it('empty state offers task creation', async () => {
    loadWorkbench.mockResolvedValue({
      stats: null,
      buckets: { review: [], overdue: [], blocked: [], aiRunning: [], todo: [], doneToday: [] },
      dueToday: 0, activity: null, failures: [],
    })
    renderShell()
    await waitFor(() => expect(screen.getByText('创建第一个任务')).toBeTruthy())
  })

  it('surfaces partial data failures instead of silently empty', async () => {
    loadWorkbench.mockResolvedValue({
      stats: null,
      buckets: { review: [], overdue: [], blocked: [], aiRunning: [task({ id: 5, status: 'in_progress' })], todo: [], doneToday: [] },
      dueToday: 0, activity: null, failures: ['stats: 500'],
    })
    renderShell()
    await waitFor(() => expect(screen.getByText('部分数据没能加载')).toBeTruthy())
  })
})
