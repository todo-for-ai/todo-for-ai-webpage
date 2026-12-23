import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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

vi.mock('../../../src/api/notifications', () => ({ notificationsApi: api }))
vi.mock('../../../src/services/websocketService', () => ({
  wsService: { on: vi.fn(() => () => {}) },
}))
vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tc: (key: string) => key,
    tp: (key: string) => key,
  }),
}))

import Notifications from '../../../src/pages/Notifications'

const item = (over: Partial<NotificationItem> = {}): NotificationItem => ({
  id: 1,
  user_id: 7,
  event_id: 'evt-1',
  event_type: 'task.assigned',
  category: 'task',
  title: '你被分配了任务',
  body: '去处理一下',
  level: 'warning',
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

const listResponse = (items: NotificationItem[], over: Record<string, unknown> = {}) => ({
  items,
  pagination: {
    page: 1, per_page: 20, total: items.length, pages: 1, has_prev: false, has_next: false,
  },
  unread_count: items.filter((i) => !i.is_read).length,
  unread_by_category: { task: 1 },
  ...over,
})

const renderPage = () => render(
  <MemoryRouter>
    <Notifications />
  </MemoryRouter>,
)

beforeEach(() => {
  vi.clearAllMocks()
  api.listNotifications.mockResolvedValue(listResponse([item()]))
  api.markAsRead.mockResolvedValue(undefined)
  api.markAsUnread.mockResolvedValue(undefined)
  api.archiveNotification.mockResolvedValue(undefined)
  api.markAllAsRead.mockResolvedValue(undefined)
  api.archiveRead.mockResolvedValue(undefined)
})

describe('Notifications page', () => {
  it('renders notifications with level, category and unread markers', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('你被分配了任务')).toBeTruthy())
    expect(screen.getByText('去处理一下')).toBeTruthy()
    expect(screen.getByText('警告')).toBeTruthy()
    expect(screen.getByText('任务')).toBeTruthy()
    expect(screen.getByText('未读')).toBeTruthy()
    expect(api.listNotifications).toHaveBeenCalledWith(expect.objectContaining({
      page: 1, perPage: 20, unreadOnly: false, category: undefined,
    }))
  })

  it('marks an unread item as read and an item as unread', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('标为已读')).toBeTruthy())
    fireEvent.click(screen.getByText('标为已读'))
    await waitFor(() => expect(api.markAsRead).toHaveBeenCalledWith(1))

    api.listNotifications.mockResolvedValue(listResponse([item({ is_read: true, read_at: '2026-12-20T11:00:00' })]))
    renderPage()
    await waitFor(() => expect(screen.getAllByText('标为未读').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByText('标为未读')[0])
    await waitFor(() => expect(api.markAsUnread).toHaveBeenCalledWith(1))
  })

  it('switches to unread-only filter and resets pagination', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('你被分配了任务')).toBeTruthy())
    fireEvent.click(screen.getByText(/仅未读/))
    await waitFor(() => expect(api.listNotifications).toHaveBeenLastCalledWith(
      expect.objectContaining({ unreadOnly: true, page: 1 }),
    ))
  })

  it('archives a notification via confirm', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('归档')).toBeTruthy())
    fireEvent.click(screen.getByText('归档'))
    await waitFor(() => expect(screen.getByText('归档这条通知？')).toBeTruthy())
    const confirmButtons = screen.getAllByRole('button', { name: /归\s*档/ })
    fireEvent.click(confirmButtons[confirmButtons.length - 1])
    await waitFor(() => expect(api.archiveNotification).toHaveBeenCalledWith(1))
  })

  it('marks all as read and archives read notifications', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('你被分配了任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '全部已读' }))
    await waitFor(() => expect(api.markAllAsRead).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: /清理已读/ }))
    await waitFor(() => expect(screen.getByText('归档所有已读通知？')).toBeTruthy())
    const clearButton = screen.getAllByRole('button').find(
      (button) => button.textContent?.replace(/\s/g, '') === '清理',
    )
    expect(clearButton).toBeTruthy()
    fireEvent.click(clearButton!)
    await waitFor(() => expect(api.archiveRead).toHaveBeenCalledTimes(1))
  })
})
