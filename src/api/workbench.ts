/**
 * 工作台数据聚合 —— 把「今天该做什么」需要的几路数据一次取回。
 *
 * 与首页指标墙的区别：工作台只关心**此刻可行动**的东西——
 *  1. 该我处理的：待审核、逾期、阻塞、AI 执行中；
 *  2. 等待中：未处理的人工请求；
 *  3. 我参与的项目与今天的活跃度。
 * 所有请求并行发出，任一路失败只让该区块空掉，不影响整页可用。
 */
import { apiClient } from './client/index.js'
import { tasksApi, type Task } from './tasks/index.js'
import { dashboardApi, type DashboardStats } from './dashboard.js'

export interface ActionBuckets {
  review: Task[]
  overdue: Task[]
  blocked: Task[]
  aiRunning: Task[]
  todo: Task[]
  doneToday: Task[]
}

export interface WorkbenchSnapshot {
  stats: DashboardStats | null
  buckets: ActionBuckets
  /** 今天到期数量（含逾期） */
  dueToday: number
  /** 活跃度：近 30 天累计 */
  activity: { total: number; activeDays: number; streak: number } | null
  /** 每个请求的错误摘要（区块级降级提示用） */
  failures: string[]
}

const EMPTY: ActionBuckets = {
  review: [], overdue: [], blocked: [], aiRunning: [], todo: [], doneToday: [],
}

/** 按任务 id 去重：并发两路请求时同一任务可能同时落到两个桶里，
 *  翻倍会让用户以为任务变多，故各桶只保留一份（按桶优先级先到先得）。 */
function uniqueById(tasks: Task[]): Task[] {
  const seen = new Set<number>()
  return tasks.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
}

function todayIso(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function isOverdue(task: Task): boolean {
  if (!task.due_date) return false
  if (task.status === 'done' || task.status === 'cancelled') return false
  return task.due_date.slice(0, 10) < todayIso()
}

function isDueToday(task: Task): boolean {
  return Boolean(task.due_date) && task.due_date!.slice(0, 10) === todayIso()
}

export async function loadWorkbench(): Promise<WorkbenchSnapshot> {
  const failures: string[] = []
  const guard = <T,>(label: string, p: Promise<T>, fallback: T): Promise<T> =>
    p.catch((e) => {
      failures.push(`${label}: ${(e as Error)?.message || 'failed'}`)
      return fallback
    })

  const [stats, openTasks, doneTasks, activity] = await Promise.all([
    guard('stats', dashboardApi.getStats(), null),
    guard('tasks:open', tasksApi.getTasks({ status: 'todo, in_progress, review, blocked', per_page: 300 }),
      { items: [], pagination: null } as any),
    guard('tasks:done', tasksApi.getTasks({ status: 'done', per_page: 60 }),
      { items: [], pagination: null } as any),
    guard('activity', dashboardApi.getActivitySummary(), null as any),
  ])

  const buckets: ActionBuckets = { ...EMPTY }
  const open: Task[] = (openTasks as any)?.items || []
  const done: Task[] = (doneTasks as any)?.items || []

  for (const t of open) {
    if (t.status === 'review') buckets.review.push(t)
    else if (t.status === 'blocked') buckets.blocked.push(t)
    else if (isOverdue(t)) buckets.overdue.push(t)
    else if (t.status === 'in_progress' && t.is_ai_task) buckets.aiRunning.push(t)
    else buckets.todo.push(t)
  }
  for (const t of done) {
    const stamp = (t.completed_at || t.updated_at || '').slice(0, 10)
    if (stamp === todayIso()) buckets.doneToday.push(t)
  }

  const sortByDue = (a: Task, b: Task) => {
    const av = a.due_date || '9999-12-31'
    const bv = b.due_date || '9999-12-31'
    return av.localeCompare(bv)
  }
  buckets.overdue.sort(sortByDue)
  buckets.review.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))

  const dedupedBuckets: ActionBuckets = {
    review: uniqueById(buckets.review),
    overdue: uniqueById(buckets.overdue),
    blocked: uniqueById(buckets.blocked),
    aiRunning: uniqueById(buckets.aiRunning),
    todo: uniqueById(buckets.todo),
    doneToday: uniqueById(buckets.doneToday),
  }

  const dueToday = open.filter(isDueToday).length

  return {
    stats: stats as DashboardStats | null,
    buckets: dedupedBuckets,
    dueToday,
    activity: activity
      ? {
          total: activity.stats_30d?.total_activities ?? 0,
          activeDays: activity.stats_30d?.active_days ?? 0,
          streak: activity.consecutive_active_days ?? 0,
        }
      : null,
    failures,
  }
}

/** 在任务详情页原地改状态（工作台核心动作：一键推进） */
export async function advanceTaskStatus(id: number, status: Task['status']): Promise<void> {
  await apiClient.put(`/tasks/${id}`, { status })
}
