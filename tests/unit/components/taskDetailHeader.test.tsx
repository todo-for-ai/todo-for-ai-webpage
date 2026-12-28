/**
 * 任务详情页头（TaskDetailHeader）回归：三块信息各自存在且不重复。
 *
 * 此前：页面顶部一条 PageIntro，下面又一张 Card 里再写标题，等于同一页有两层标题。
 * 收敛后：面包屑 → 标题 → 状态 + 操作，说明由 PageHeader 的 intro 承担一次。
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({ tp: (k: string) => k, tc: (k: string) => k, t: (k: string) => k }),
}))

import { TaskDetailHeader } from '../../../src/pages/components/TaskDetail/TaskDetailHeader'

const task = { id: 7, project_id: 3, title: '修复登录页', status: 'in_progress' }
const projects = [{ id: 3, name: '官网改造' }]

function renderHeader(extra: Record<string, unknown> = {}) {
  return render(
    <TaskDetailHeader
      task={task}
      projects={projects}
      navigate={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onRefresh={vi.fn()}
      tp={(k: string) => k}
      {...extra}
    />,
  )
}

describe('TaskDetailHeader', () => {
  it('渲染面包屑、任务标题、项目名与状态标签', () => {
    const { container } = renderHeader()
    // 标题同时出现在面包屑末项与页头标题，这是有意为之（面包屑路径可读）
    expect(screen.getAllByText('修复登录页').length).toBe(2)
    // 项目名同样出现在面包屑与页头摘要
    expect(screen.getAllByText('官网改造').length).toBe(2)
    expect(container.querySelector('.ui-page-header__above')).not.toBeNull()
    expect(container.querySelector('.page-title')?.textContent).toBe('修复登录页')
    // 状态标签在操作区，不重复出现在标题行
    expect(screen.getAllByText('status.in_progress')).toHaveLength(1)
  })

  it('操作区包含刷新/编辑/删除三个按钮', () => {
    const { container } = renderHeader()
    const buttons = container.querySelectorAll('.ui-page-header__actions button')
    expect(buttons.length).toBeGreaterThanOrEqual(3)
  })

  it('传 intro 时页内说明只渲染一次', () => {
    renderHeader({
      intro: { storageKey: 'page-intro:taskDetail:test', title: '任务详情看什么？', description: '字段含义见各字段问号。' },
    })
    expect(screen.getAllByText('任务详情看什么？')).toHaveLength(1)
  })
})
