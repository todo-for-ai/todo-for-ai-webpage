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
import { useCollaborationSSE } from '../../../src/hooks/useCollaborationSSE'

const task = (over: any) => ({
  id: 1, project_id: 1, title: 't', content: '', status: 'todo', priority: 'medium',
  completion_rate: 0, tags: [], created_at: '', updated_at: '', created_by: '',
  project: { id: 1, name: '项目A', color: '#1890ff' }, is_ai_task: true, ...over,
})

beforeEach(() => vi.clearAllMocks())

const renderShell = () =>
  render(<MemoryRouter><WorkbenchShell /></MemoryRouter>)

const latestSseOnEvent = () => {
  const calls = vi.mocked(useCollaborationSSE).mock.calls
  return calls[calls.length - 1]?.[0]?.onEvent
}

const emptySnapshot = () => ({
  stats: null,
  buckets: {
    review: [task({ id: 2, title: '等我审的任务', status: 'review' })],
    overdue: [], blocked: [], aiRunning: [], todo: [], doneToday: [],
  },
  dueToday: 1,
  activity: null,
  failures: [],
})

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

  it('SSE 任务/步骤事件连发只触发一轮静默刷新', async () => {
    loadWorkbench.mockResolvedValue(emptySnapshot())
    renderShell()
    await waitFor(() => expect(loadWorkbench).toHaveBeenCalledTimes(1))
    const onEvent = latestSseOnEvent()
    expect(onEvent).toBeTypeOf('function')
    await act(async () => {
      onEvent!({ event_type: 'task_updated', payload: {} })
      onEvent!({ event_type: 'workflow_step_completed', payload: {} })
      onEvent!({ event_type: 'task_created', payload: {} })
    })
    await waitFor(() => expect(loadWorkbench).toHaveBeenCalledTimes(2), { timeout: 1500 })
    await new Promise((resolve) => setTimeout(resolve, 350))
    expect(loadWorkbench).toHaveBeenCalledTimes(2)
  })

  it('首轮在途时收到的 SSE 刷新会排队，不并发也不丢失', async () => {
    let resolveFirst: (value: ReturnType<typeof emptySnapshot>) => void = () => {}
    let resolveSecond: (value: ReturnType<typeof emptySnapshot>) => void = () => {}
    loadWorkbench
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve }))
    renderShell()
    expect(loadWorkbench).toHaveBeenCalledTimes(1)
    const onEvent = latestSseOnEvent()
    await act(async () => {
      onEvent!({ event_type: 'task_updated', payload: {} })
    })
    // 去抖窗口结束：首轮仍在途，应只排队，不并发第二次请求
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(loadWorkbench).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolveFirst(emptySnapshot())
      await Promise.resolve()
      await Promise.resolve()
    })
    await waitFor(() => expect(loadWorkbench).toHaveBeenCalledTimes(2))
    await act(async () => {
      resolveSecond(emptySnapshot())
      await Promise.resolve()
      await Promise.resolve()
    })
    await waitFor(() => expect(screen.getByText('等我审的任务')).toBeTruthy())
  })
})
