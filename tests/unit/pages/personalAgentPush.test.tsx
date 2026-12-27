import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

/**
 * T4 主动推送可观测（前端）：状态条渲染 + 保存调用。
 *
 * 约定：
 * - 假 API 用 vi.hoisted（mock 工厂会被提升，直接引用会撞 TDZ）；
 * - 断言「保存」走 PUT /agents/personal 的 settings.push，且**合并旧 settings**，
 *   不把 theme 等无关键抹掉（后端对 settings 是整体替换）。
 */

const { api } = vi.hoisted(() => ({
  api: {
    getPushHistory: vi.fn(),
    getPush: vi.fn(),
    getMyAgent: vi.fn(),
    updateMyAgent: vi.fn(),
    markConversationRead: vi.fn(),
  },
}))

vi.mock('../../../src/api/personalAgent', () => ({
  personalAgentApi: api,
}))

import PushStatusBar from '../../../src/pages/personal-agent/PushStatusBar'
import { INTERVAL_OPTIONS } from '../../../src/pages/personal-agent/pushIntervals'

function makeHistory(overrides: Record<string, unknown> = {}) {
  return {
    items: [
      {
        id: 21,
        kind: 'digest',
        conversation_id: 7,
        created_at: new Date().toISOString(),
        summary: '2 个任务今天到期',
        read: false,
      },
      {
        id: 18,
        kind: 'reminder',
        conversation_id: 7,
        created_at: new Date(Date.now() - 3_600_000).toISOString(),
        summary: '⏰ 提醒：回评审意见',
        read: true,
      },
    ],
    total: 2,
    unread: 1,
    push: {
      enabled: true,
      interval_minutes: 30,
      scheduler_running: true,
      effective: true,
      last_push_at: new Date(Date.now() - 600_000).toISOString(),
    },
    ...overrides,
  }
}

describe('PushStatusBar 渲染', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getPushHistory.mockResolvedValue(makeHistory())
    api.getMyAgent.mockResolvedValue({
      id: 1, user_id: 9, agent_id: 2,
      settings: { theme: 'dark', push: { enabled: true, interval_minutes: 30 } },
      push: { enabled: true, interval_minutes: 30, scheduler_running: true, effective: true },
    })
    api.updateMyAgent.mockResolvedValue({
      id: 1,
      settings: { theme: 'dark', push: { enabled: false, interval_minutes: 15 } },
      push: { enabled: false, interval_minutes: 15, scheduler_running: true, effective: false },
    })
  })

  it('展示开关状态、频率、上次推送与未读数', async () => {
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText('主动推送')).toBeTruthy())
    await waitFor(() => expect(screen.getByText('开启')).toBeTruthy())
    expect(screen.getByText('1 条未读')).toBeTruthy()
    expect(screen.getAllByLabelText('推送频率').length).toBeGreaterThan(0)
    expect(screen.getByText('上次推送：10 分钟前')).toBeTruthy()
    expect(api.getPushHistory).toHaveBeenCalledWith(20)
  })

  it('历史条目区分摘要/提醒并标出未读', async () => {
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText('2 个任务今天到期')).toBeTruthy())
    expect(screen.getByText('⏰ 提醒：回评审意见')).toBeTruthy()
    expect(screen.getByText('摘要')).toBeTruthy()
    expect(screen.getByText('提醒')).toBeTruthy()
    expect(screen.getByText('未读')).toBeTruthy()
  })

  it('调度线程没跑时给出手动补推提示', async () => {
    api.getPushHistory.mockResolvedValueOnce(makeHistory({
      push: {
        enabled: true, interval_minutes: 30,
        scheduler_running: false, effective: false, last_push_at: null,
      },
    }))
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText('已设置但调度未运行')).toBeTruthy())
    expect(screen.getByText(/后台调度未启动/)).toBeTruthy()
  })

  it('历史为空时给出空态文案', async () => {
    api.getPushHistory.mockResolvedValueOnce(makeHistory({ items: [], total: 0, unread: 0 }))
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText(/还没有主动推送/)).toBeTruthy())
  })

  it('refreshSignal 变化时重拉状态（置读后未读归零要立刻反映）', async () => {
    const { rerender } = render(<PushStatusBar refreshSignal={0} />)
    await waitFor(() => expect(screen.getByText('1 条未读')).toBeTruthy())
    expect(api.getPushHistory).toHaveBeenCalledTimes(1)

    api.getPushHistory.mockResolvedValueOnce(makeHistory({
      unread: 0,
      items: makeHistory().items.map((item) => ({ ...item, read: true })),
    }))
    rerender(<PushStatusBar refreshSignal={1} />)
    await waitFor(() => expect(screen.queryByText('1 条未读')).toBeNull())
    expect(api.getPushHistory).toHaveBeenCalledTimes(2)
  })
})

describe('PushStatusBar 保存', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getPushHistory.mockResolvedValue(makeHistory())
    api.getMyAgent.mockResolvedValue({
      id: 1, user_id: 9, agent_id: 2,
      settings: { theme: 'dark', push: { enabled: true, interval_minutes: 30 } },
      push: { enabled: true, interval_minutes: 30, scheduler_running: true, effective: true },
    })
    api.updateMyAgent.mockResolvedValue({
      id: 1,
      settings: { theme: 'dark', push: { enabled: true, interval_minutes: 60 } },
      push: { enabled: true, interval_minutes: 60, scheduler_running: true, effective: true },
    })
  })

  it('档位只有 15/30/60（关 = 开关关闭）', () => {
    expect([...INTERVAL_OPTIONS]).toEqual([15, 30, 60])
  })

  it('保存时合并旧 settings，只覆盖 push 块', async () => {
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText('开启')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
    await waitFor(() => expect(api.updateMyAgent).toHaveBeenCalledTimes(1))

    const payload = api.updateMyAgent.mock.calls[0][0]
    expect(payload.settings).toEqual({
      theme: 'dark',
      push: { enabled: true, interval_minutes: 30 },
    })
    // 保存后重新拉历史，用后端归一化的结果回填
    expect(api.getPushHistory).toHaveBeenCalledTimes(2)
  })

  it('关掉推送时写入 enabled=false', async () => {
    render(<PushStatusBar />)
    await waitFor(() => expect(screen.getByText('开启')).toBeTruthy())

    fireEvent.click(screen.getByLabelText('主动推送开关'))
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
    await waitFor(() => expect(api.updateMyAgent).toHaveBeenCalledTimes(1))
    expect(api.updateMyAgent.mock.calls[0][0].settings.push).toEqual({
      enabled: false,
      interval_minutes: 30,
    })
  })

  it('点「查看」把会话 id 交给父组件', async () => {
    const onOpenConversation = vi.fn()
    render(<PushStatusBar onOpenConversation={onOpenConversation} />)
    await waitFor(() => expect(screen.getByText('2 个任务今天到期')).toBeTruthy())
    fireEvent.click(screen.getAllByText('查看')[0])
    expect(onOpenConversation).toHaveBeenCalledWith(7)
  })
})
