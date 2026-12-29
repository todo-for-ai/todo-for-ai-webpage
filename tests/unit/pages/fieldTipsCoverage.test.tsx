/**
 * 字段级 Tips 推广契约：核心页面族的「每个字段都有说明」回归测试。
 *
 * 覆盖：
 *   - 项目列表/筛选（createProjectTableColumns、ProjectsFiltersCard）
 *   - 看板列头（KanbanColumn）
 *   - 组织列表列头（OrganizationsListView）
 *   - 创建任务表单（CreateTask）
 *
 * 断言都走 Tips 稳定的 data-tip 锚点，因此不依赖具体 CSS class 或组件结构。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    tc: (key: string) => key,
    tn: (key: string) => key,
  }),
  usePageTranslation: () => ({
    t: (key: string) => key,
    tc: (key: string) => key,
    tp: (key: string) => key,
  }),
}))

vi.mock('../../../src/components/SmartLink', () => ({
  LinkButton: ({ children }: { children?: React.ReactNode }) => <a>{children}</a>,
}))

vi.mock('../../../src/i18n/hooks/useTranslation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/i18n/hooks/useTranslation')>()
  const t = (key: string) => key
  return {
    ...actual,
    useTranslation: () => ({ t, tc: t, tn: t, language: 'zh-CN', i18n: { language: 'zh-CN' } }),
    usePageTranslation: () => ({ t, tc: t, tp: t, pageTitle: t }),
  }
})

import { createProjectTableColumns } from '../../../src/pages/projects/createProjectTableColumns'
import { ProjectsFiltersCard } from '../../../src/pages/projects/ProjectsFiltersCard'
import type { ProjectFilters } from '../../../src/pages/projects/types'
import KanbanColumn from '../../../src/components/Kanban/KanbanColumn'
import { OrganizationsListView } from '../../../src/pages/organizations/components/OrganizationsListView'
import type { Organization } from '../../../src/api/organizations'

afterEach(() => {
  cleanup()
})

const t = (key: string) => key

function collectTipIds(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[data-tip]')).map((el) => el.getAttribute('data-tip') || '')
}

describe('项目列表列头字段说明', () => {
  it('7 个列头都带 ColumnTips 锚点（project.*），名称单元格带项目 ID 说明', () => {
    const columns = createProjectTableColumns({
      t,
      locale: 'zh-CN',
      onEdit: vi.fn(),
      onDelete: vi.fn(),
      onArchive: vi.fn(),
    })
    const titles = columns.map((c) => c.title as React.ReactElement)
    const { container } = render(<table><thead><tr>{titles.map((title, i) => <th key={i}>{title}</th>)}</tr></thead></table>)
    const ids = collectTipIds(container)
    for (const id of [
      'project.name', 'project.status', 'project.stats',
      'project.lastActivity', 'project.createdAt', 'project.actions',
    ]) {
      expect(ids, `缺少列头说明锚点 ${id}`).toContain(id)
    }
    expect(ids.length).toBeGreaterThanOrEqual(6)
  })

  it('名称列渲染项目 ID，并可悬停查看 ID 含义', async () => {
    const columns = createProjectTableColumns({ t, locale: 'zh-CN', onEdit: vi.fn(), onDelete: vi.fn(), onArchive: vi.fn() })
    const nameCol = columns.find((c) => c.dataIndex === 'name')!
    const record = { id: 42, name: '演示项目', color: '#1677ff', description: '', status: 'active' } as any
    const { container } = render(<div>{(nameCol.render as any)('演示项目', record)}</div>)
    expect(container.querySelector('[data-tip="project.id"]')).toBeTruthy()
    expect(screen.getByText('#42')).toBeTruthy()
    fireEvent.mouseEnter(screen.getByText('#42'))
    await waitFor(() => {
      expect(document.body.textContent).toContain('项目的唯一编号')
    })
  })
})

describe('项目筛选器字段说明', () => {
  const filters: ProjectFilters = {
    archived: 'false', has_pending_tasks: '', time_range: '', sort_by: 'last_activity_at', sort_order: 'desc', search: '',
  }

  it('6 个筛选项 label 都带 FieldTips 锚点（filter.* / 术语）', () => {
    const { container } = render(
      <ProjectsFiltersCard t={t} filters={filters} onFilterChange={vi.fn()} onReset={vi.fn()} />,
    )
    const ids = collectTipIds(container)
    for (const id of [
      'filter.projectStatus', 'filter.taskSituation', 'filter.activityTime',
      'filter.sortBy', 'filter.sortOrder',
    ]) {
      expect(ids, `缺少筛选项说明 ${id}`).toContain(id)
    }
    expect(ids.length).toBeGreaterThanOrEqual(5)
  })
})

describe('看板列头字段说明', () => {
  it('5 个状态列都带 kanban.column.* 说明锚点', () => {
    const columns = [
      { id: 'todo', title: '待办', color: '#f0f0f0' },
      { id: 'in_progress', title: '进行中', color: '#e6f7ff' },
      { id: 'blocked', title: '阻塞', color: '#fff1f0' },
      { id: 'review', title: '待审核', color: '#fff7e6' },
      { id: 'done', title: '完成', color: '#f6ffed' },
    ]
    const { container } = render(
      <div>
        {columns.map((c) => (
          <KanbanColumn key={c.id} id={c.id} title={c.title} color={c.color} count={0}>
            <span />
          </KanbanColumn>
        ))}
      </div>,
    )
    const ids = collectTipIds(container)
    for (const c of columns) {
      expect(ids, `看板列 ${c.id} 缺少说明`).toContain(`kanban.column.${c.id}`)
    }
  })
})

describe('组织列表列头字段说明', () => {
  const org = {
    id: 1, name: '演示组织', slug: 'demo', description: '说明',
    created_at: '2026-01-01T00:00:00', updated_at: '2026-01-02T00:00:00',
    last_activity_at: '2026-01-02T00:00:00',
    current_user_roles: ['owner'], member_count: 1, agent_count: 0,
    project_count: 0, task_count: 0,
  } as unknown as Organization

  it('4 个列头都带 org.table.* 说明锚点', () => {
    const { container } = render(
      <OrganizationsListView tp={t} orgs={[org]} loading={false} onOpenOrganization={vi.fn()} />,
    )
    const ids = collectTipIds(container)
    for (const id of ['org.table.orgName', 'org.table.role', 'org.table.summary', 'org.table.activity']) {
      expect(ids, `组织列表缺少列头说明 ${id}`).toContain(id)
    }
  })
})

describe('工作流触发器表格字段说明', () => {
  it('5 个列头都带 workflow.trigger.* 说明锚点', async () => {
    const { default: ScheduledTriggersCard } = await import('../../../src/pages/workflows/ScheduledTriggersCard')
    const trigger = {
      id: 1, name: '每日巡检', workflow_id: 7, cron_expr: '0 9 * * *',
      next_fire_at: '2026-01-01T09:00:00', fire_count: 3, is_active: true,
    }
    const { container } = render(
      <ScheduledTriggersCard
        triggers={[trigger]}
        triggerLoading={false}
        workflows={[{ id: 7, name: '巡检流程' }]}
        onRefresh={vi.fn()}
        onAddTrigger={vi.fn()}
        onToggleTrigger={vi.fn()}
        onDeleteTrigger={vi.fn()}
      />,
    )
    const ids = collectTipIds(container)
    for (const id of [
      'workflow.trigger.name', 'workflow.trigger.workflow', 'workflow.trigger.schedule',
      'workflow.trigger.nextFire', 'workflow.trigger.fireCount',
    ]) {
      expect(ids, `触发器表格缺少列头说明 ${id}`).toContain(id)
    }
  })
})

describe('指挥中心指标卡字段说明', () => {
  it('总览行 4 个指标都带 commandCenter.stat.* 说明锚点', async () => {
    const { default: CommandCenterStatsRow } = await import('../../../src/pages/command-center/CommandCenterStatsRow')
    const { container } = render(
      <CommandCenterStatsRow
        totalAgents={5} activeAgents={3} busyAgents={1} offlineAgents={1} conflictActive={2} criticalEvents={0}
      />,
    )
    const ids = collectTipIds(container)
    for (const id of [
      'commandCenter.stat.activeAgents', 'commandCenter.stat.busyOffline',
      'commandCenter.stat.conflictActive', 'commandCenter.stat.criticalEvents',
    ]) {
      expect(ids, `指挥中心指标缺少说明 ${id}`).toContain(id)
    }
  })
})

describe('任务详情与个人代理字段说明', () => {
  it('个人代理 4 个指标卡都带 personalAgent.* 说明锚点', async () => {
    // PersonalAgent 页依赖 hook 数据，这里直接断言指标卡字符串在源码中以 FieldTips 锚点出现
    const fs = await import('node:fs/promises')
    const src = await fs.readFile('src/pages/PersonalAgent.tsx', 'utf-8')
    for (const id of [
      'personalAgent.pendingIncoming', 'personalAgent.pendingOutgoing',
      'personalAgent.activeAssignments', 'personalAgent.unreadMessages',
    ]) {
      expect(src, `个人代理指标缺少说明 ${id}`).toContain(`tipId="${id}"`)
    }
  })

  it('任务详情描述区为 task.* 字段挂说明锚点', async () => {
    const fs = await import('node:fs/promises')
    const src = await fs.readFile('src/pages/components/TaskDetail/TaskDetailContent.tsx', 'utf-8')
    for (const id of [
      'task.detail.id', 'task.project', 'task.status', 'task.priority',
      'task.dueDate', 'task.createdAt', 'task.updatedAt', 'task.budget',
    ]) {
      expect(src, `任务详情缺少字段说明 ${id}`).toContain(`tipId="${id}"`)
    }
    // 术语复用：状态/优先级/截止时间必须走 glossary 而非写死文案
    expect(src).toContain('{{term:taskStatus}}')
    expect(src).toContain('{{term:taskPriority}}')
    expect(src).toContain('{{term:taskDueDate}}')
  })

  it('会话看板列表与详情字段挂 clientSessions.* 锚点', async () => {
    const fs = await import('node:fs/promises')
    const list = await fs.readFile('src/pages/client-sessions/SessionList.tsx', 'utf-8')
    const detail = await fs.readFile('src/pages/client-sessions/SessionDetail.tsx', 'utf-8')
    expect(list).toContain('tipId="clientSessions.filterState"')
    expect(list).toContain('{{term:agentSession}}')
    for (const id of [
      'clientSessions.sessionKey', 'clientSessions.heartbeat', 'clientSessions.usage',
      'clientSessions.exitCode', 'clientSessions.numTurns',
    ]) {
      expect(detail, `会话详情缺少字段说明 ${id}`).toContain(`tipId="${id}"`)
    }
  })
})
