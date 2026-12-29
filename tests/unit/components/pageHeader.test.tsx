/**
 * PageHeader 统一页头契约：
 *   - 标题 / 常驻说明 / 操作区三段结构固定（.ui-page-header__*）
 *   - intro 只在给 storageKey 且 showIntro 时渲染，关闭后记忆
 *   - 无 summary / 无 actions 时不渲染空节点（不产生多余留白）
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { PageHeader } from '../../../src/components/common/PageHeader'

afterEach(() => cleanup())

beforeEach(() => {
  localStorage.clear()
})

describe('PageHeader', () => {
  it('渲染标题、常驻说明与操作区', () => {
    const { container } = render(
      <PageHeader
        title="通知中心"
        summary="查看任务创建、完成、被分配和被提及等站内消息。"
        actions={<button type="button">全部已读</button>}
      />,
    )
    expect(container.querySelector('.ui-page-header')).toBeTruthy()
    expect(screen.getByText('通知中心')).toBeTruthy()
    expect(container.querySelector('.page-description')?.textContent)
      .toContain('站内消息')
    expect(container.querySelector('.ui-page-header__actions')).toBeTruthy()
  })

  it('summary 与 actions 缺失时不产生空容器', () => {
    const { container } = render(<PageHeader title="仅标题" />)
    expect(container.querySelector('.page-description')).toBeNull()
    expect(container.querySelector('.ui-page-header__actions')).toBeNull()
  })

  it('intro 按 storageKey 记忆关闭状态', () => {
    const intro = {
      storageKey: 'page-intro:test:t4',
      title: '这个页面是干什么的？',
      description: '第一次进来看到的说明。',
    }
    render(<PageHeader title="测试" intro={intro} />)
    expect(screen.getByText('这个页面是干什么的？')).toBeTruthy()
    cleanup()

    localStorage.setItem(intro.storageKey, '1')
    render(<PageHeader title="测试" intro={intro} />)
    expect(screen.queryByText('这个页面是干什么的？')).toBeNull()
  })

  it('showIntro=false 时即使给了 intro 也不渲染', () => {
    render(
      <PageHeader
        title="测试"
        showIntro={false}
        intro={{ storageKey: 'k', title: 't', description: 'd' }}
      />,
    )
    expect(screen.queryByText('t')).toBeNull()
  })

  it('above 区域用于面包屑/返回按钮', () => {
    const { container } = render(
      <PageHeader title="任务详情" above={<span>返回项目</span>} />,
    )
    expect(container.querySelector('.ui-page-header__above')?.textContent).toContain('返回项目')
  })
})
