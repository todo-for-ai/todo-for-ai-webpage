import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

import MessagesCard from '../../../src/pages/personal-agent/MessagesCard'
import { MessageBubble, failureHint, attachmentsOf } from '../../../src/pages/personal-agent/MessageBubble'
import type { PersonalAgentChatMessage } from '../../../src/api/personalAgent'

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

function chatMessage(overrides: Partial<PersonalAgentChatMessage> = {}): PersonalAgentChatMessage {
  return {
    id: 1,
    role: 'assistant',
    content: '好的',
    status: 'done',
    tool_calls: [],
    metadata: {},
    ...overrides,
  }
}

describe('MessageBubble 引用与失败原因', () => {
  it('用户消息挂上任务引用时展示引用标签', () => {
    const message = chatMessage({
      role: 'user',
      content: '这条怎么推进？',
      metadata: {
        attachments: [
          { type: 'task', task_id: 12, title: '上线检查', status: 'todo' },
          { type: 'link', url: 'https://example.com/runbook', title: '发布手册' },
        ],
      },
    })
    render(<MessageBubble message={message} />)
    expect(screen.getByText('这条怎么推进？')).toBeTruthy()
    expect(screen.getByText(/#12 上线检查/)).toBeTruthy()
    expect(screen.getByText('发布手册')).toBeTruthy()
    const link = screen.getByText('发布手册').closest('a')
    expect(link?.getAttribute('href')).toBe('https://example.com/runbook')
  })

  it('没有 attachments 时不渲染引用标签', () => {
    render(<MessageBubble message={chatMessage({ role: 'user', content: '你好' })} />)
    expect(screen.queryByText('这轮对话引用了：')).toBeNull()
    expect(attachmentsOf(chatMessage())).toEqual([])
  })

  it('失败消息展示失败原因与重试次数', () => {
    const message = chatMessage({
      status: 'failed',
      content: '这次没能拿到回复，稍后可以再试一次。',
      metadata: { error_code: 'STREAM_HTTP', error: 'API returned 503', attempt: 4 },
    })
    render(<MessageBubble message={message} />)
    expect(screen.getByText(/失败原因：模型接口报错 · 已自动重试 3 次 · API returned 503/)).toBeTruthy()
    expect(screen.getByText('（发一条新消息就能重来，不用刷新页面）')).toBeTruthy()
  })

  it('failureHint 对成功消息返回 null，对没有元数据的失败消息也返回 null', () => {
    expect(failureHint(chatMessage())).toBeNull()
    expect(failureHint(chatMessage({ status: 'failed', metadata: {} }))).toBeNull()
    expect(failureHint(chatMessage({ status: 'failed', metadata: { error: 'boom' } }))).toBe('boom')
    expect(
      failureHint(chatMessage({ status: 'failed', metadata: { error_code: 'STREAM_NETWORK' } })),
    ).toBe('网络中断')
  })

  it('引用行过长时截断，不撑破气泡', () => {
    const longTitle = 'X'.repeat(400)
    render(
      <MessageBubble
        message={chatMessage({ role: 'user', content: '看这条', metadata: { attachments: [{ type: 'file', name: longTitle }] } })}
      />,
    )
    const tag = screen.getByText(longTitle)
    expect(tag.getAttribute('style') || '').toContain('text-overflow')
  })
})
