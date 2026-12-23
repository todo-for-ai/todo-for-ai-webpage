import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { NotificationItem } from '../../../src/api/notificationTypes'

const api = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markAsRead: vi.fn(),
  markAsUnread: vi.fn(),
  archiveNotification: vi.fn(),
  unarchiveNotification: vi.fn(),
  markAllAsRead: vi.fn(),
  archiveRead: vi.fn(),
  getEventCatalog: vi.fn(),
}))

const { ws, listeners } = vi.hoisted(() => {
  const listeners = new Map<string, Set<(data?: unknown) => void>>()
  return {
    listeners,
    ws: {
      on: vi.fn((event: string, handler: (data?: unknown) => void) => {
        if (!listeners.has(event)) listeners.set(event, new Set())
        listeners.get(event)!.add(handler)
        return () => { listeners.get(event)!.delete(handler) }
      }),
      emitWs: (event: string, data?: unknown) => {
        listeners.get(event)?.forEach((handler) => handler(data))
      },
    },
  }
})

vi.mock('../../../src/api/notifications', () => ({ notificationsApi: api }))
vi.mock('../../../src/services/websocketService', () => ({ wsService: { on: ws.on } }))
vi.mock('../../../src/components/common/PaletteSwitcher', () => ({ default: () => null }))

import NotificationBell from '../../../src/components/NotificationBell'

const item = (over: Partial<NotificationItem> = {}): NotificationItem => ({
  id: 1,
  user_id: 7,
  event_id: 'evt-1',
  event_type: 'task.assigned',
  category: 'task',
  title: '你被分配了任务',
  body: '去处理一下',
  level: 'info',
  link_url: '/todo-for-ai/pages/tasks/1',
  resource_type: 'task',
  extra_payload: {},
  read_at: null,
  archived_at: null,
  dedup_key: 'k1',
  created_at: '2026-12-20T10:00:00',
  updated_at: '2026-12-20T10:00:00',
  is_read: false,
  ...over,
})

const response = (items: NotificationItem[], unreadCount = 1) => ({
  items,
  pagination: { page: 1, per_page: 10, total: items.length, pages: 1, has_prev: false, has_next: false },
  unread_count: unreadCount,
  unread_by_category: { task: unreadCount },
})

const renderBell = () => render(
  <MemoryRouter initialEntries={['/todo-for-ai/pages']}>
    <Routes>
      <Route path="/todo-for-ai/pages" element={<NotificationBell />} />
      <Route path="/todo-for-ai/pages/tasks/:id" element={<div>任务详情页</div>} />
      <Route path="/todo-for-ai/pages/notifications" element={<div>通知中心页</div>} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  vi.clearAllMocks()
  listeners.clear()
  api.listNotifications.mockResolvedValue(response([item()]))
  api.markAsRead.mockResolvedValue(undefined)
  api.markAllAsRead.mockResolvedValue(undefined)
})

describe('NotificationBell', () => {
  it('loads notifications on mount and shows unread items in dropdown', async () => {
    renderBell()
    await waitFor(() => expect(api.listNotifications).toHaveBeenCalledWith(expect.objectContaining({ page: 1, perPage: 10 })))
    fireEvent.click(screen.getByTestId('notification-bell'))
    await waitFor(() => expect(screen.getByText('你被分配了任务')).toBeTruthy())
    expect(screen.getByText('去处理一下')).toBeTruthy()
    expect(screen.getByText('1 条未读')).toBeTruthy()
  })

  it('marks an item as read and navigates to its link when clicked', async () => {
    renderBell()
    fireEvent.click(screen.getByTestId('notification-bell'))
    await waitFor(() => expect(screen.getByText('你被分配了任务')).toBeTruthy())
    fireEvent.click(screen.getByTestId('notification-bell-item'))
    await waitFor(() => expect(api.markAsRead).toHaveBeenCalledWith(1))
    await waitFor(() => expect(screen.getByText('任务详情页')).toBeTruthy())
  })

  it('marks all notifications as read and refreshes from websocket events', async () => {
    renderBell()
    await waitFor(() => expect(api.listNotifications).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByTestId('notification-bell'))
    await waitFor(() => expect(screen.getByTestId('notification-bell-mark-all')).toBeTruthy())
    fireEvent.click(screen.getByTestId('notification-bell-mark-all'))
    await waitFor(() => expect(api.markAllAsRead).toHaveBeenCalledTimes(1))

    const callsBefore = api.listNotifications.mock.calls.length
    ws.emitWs('notification', { id: 2 })
    await waitFor(() => expect(api.listNotifications.mock.calls.length).toBeGreaterThan(callsBefore))
  })
})
