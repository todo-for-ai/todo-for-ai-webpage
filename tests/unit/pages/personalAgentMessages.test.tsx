import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

import MessagesCard from '../../../src/pages/personal-agent/MessagesCard'

const unreadMessage = {
  id: 11,
  from_user_id: 2,
  from_agent_id: 3,
  to_user_id: 4,
  to_agent_id: 5,
  content: '部署脚本的权限看下',
  unread: true,
  direction: 'incoming' as const,
  from_agent_name: '小艾',
  created_at: '2026-11-11T10:00:00',
  task: { id: 9, title: '上线检查' },
}

describe('MessagesCard', () => {
  it('展示未读消息、任务标签并支持单条已读', () => {
    const onMarkRead = vi.fn()
    render(
      <MessagesCard
        messages={[unreadMessage]}
        direction="incoming"
        unreadCount={1}
        onSwitchDirection={vi.fn()}
        onMarkRead={onMarkRead}
      />,
    )

    expect(screen.getByText('部署脚本的权限看下')).toBeTruthy()
    expect(screen.getByText('小艾')).toBeTruthy()
    expect(screen.getByText('未读')).toBeTruthy()
    expect(screen.getByText('上线检查')).toBeTruthy()

    fireEvent.click(screen.getByText('已读'))
    expect(onMarkRead).toHaveBeenCalledWith([11])
  })

  it('全部已读与方向切换回调', () => {
    const onMarkRead = vi.fn()
    const onSwitchDirection = vi.fn()
    render(
      <MessagesCard
        messages={[unreadMessage]}
        direction="incoming"
        unreadCount={3}
        onSwitchDirection={onSwitchDirection}
        onMarkRead={onMarkRead}
      />,
    )

    fireEvent.click(screen.getByText('全部已读'))
    expect(onMarkRead).toHaveBeenCalledWith(undefined, true)

    fireEvent.click(screen.getByText('发出的'))
    expect(onSwitchDirection).toHaveBeenCalledWith('outgoing')
  })

  it('空收件箱展示空状态，发件方向不显示未读标签', () => {
    const { rerender } = render(
      <MessagesCard
        messages={[]}
        direction="incoming"
        unreadCount={0}
        onSwitchDirection={vi.fn()}
        onMarkRead={vi.fn()}
      />,
    )
    expect(screen.getByText('还没有收到私信')).toBeTruthy()

    rerender(
      <MessagesCard
        messages={[unreadMessage]}
        direction="outgoing"
        unreadCount={1}
        onSwitchDirection={vi.fn()}
        onMarkRead={vi.fn()}
      />,
    )
    expect(screen.queryByText('未读')).toBeNull()
    expect(screen.getByText('部署脚本的权限看下')).toBeTruthy()
  })
})
