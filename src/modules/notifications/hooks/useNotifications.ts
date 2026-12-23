import { useCallback, useEffect, useRef, useState } from 'react'
import { notificationsApi } from '../../../api/notifications'
import type { NotificationItem } from '../../../api/notificationTypes'

export interface NotificationPagination {
  page: number
  per_page: number
  total: number
  pages: number
  has_prev: boolean
  has_next: boolean
}

export interface UseNotificationsOptions {
  unreadOnly?: boolean
  category?: string
  level?: string
  includeArchived?: boolean
  page?: number
  perPage?: number
}

const DEFAULT_PAGINATION: NotificationPagination = {
  page: 1,
  per_page: 20,
  total: 0,
  pages: 1,
  has_prev: false,
  has_next: false,
}

export const useNotifications = (options?: UseNotificationsOptions) => {
  const unreadOnly = options?.unreadOnly
  const category = options?.category
  const level = options?.level
  const includeArchived = options?.includeArchived
  const page = options?.page || 1
  const perPage = options?.perPage || 20

  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadByCategory, setUnreadByCategory] = useState<Record<string, number>>({})
  const [pagination, setPagination] = useState<NotificationPagination>(DEFAULT_PAGINATION)
  const requestSeq = useRef(0)

  const reload = useCallback(async () => {
    const seq = ++requestSeq.current
    try {
      setLoading(true)
      const listResponse = await notificationsApi.listNotifications({
        unreadOnly,
        category: category && category !== 'all' ? category : undefined,
        level,
        includeArchived,
        page,
        perPage,
      })
      let count = listResponse.unread_count
      let byCategory = listResponse.unread_by_category
      // 兼容旧版后端（列表接口还没带未读统计时回退一次 unread-count）
      if (typeof count !== 'number' || !byCategory) {
        const unreadResponse = await notificationsApi.getUnreadCount()
        if (typeof count !== 'number') count = unreadResponse.count || 0
        if (!byCategory) byCategory = unreadResponse.by_category || {}
      }
      if (seq !== requestSeq.current) return
      setItems(listResponse.items || [])
      setPagination({ ...DEFAULT_PAGINATION, ...(listResponse.pagination || {}) })
      setUnreadCount(count || 0)
      setUnreadByCategory(byCategory || {})
    } finally {
      if (seq === requestSeq.current) setLoading(false)
    }
  }, [unreadOnly, category, level, includeArchived, page, perPage])

  const markAsRead = useCallback(async (notificationId: number) => {
    await notificationsApi.markAsRead(notificationId)
    await reload()
  }, [reload])

  const markAsUnread = useCallback(async (notificationId: number) => {
    await notificationsApi.markAsUnread(notificationId)
    await reload()
  }, [reload])

  const archive = useCallback(async (notificationId: number) => {
    await notificationsApi.archiveNotification(notificationId)
    await reload()
  }, [reload])

  const unarchive = useCallback(async (notificationId: number) => {
    await notificationsApi.unarchiveNotification(notificationId)
    await reload()
  }, [reload])

  const markAllAsRead = useCallback(async () => {
    await notificationsApi.markAllAsRead()
    await reload()
  }, [reload])

  const archiveRead = useCallback(async () => {
    await notificationsApi.archiveRead()
    await reload()
  }, [reload])

  useEffect(() => {
    void reload().catch((error) => {
      console.error('Failed to load notifications:', error)
    })
  }, [reload])

  return {
    loading,
    items,
    unreadCount,
    unreadByCategory,
    pagination,
    reload,
    markAsRead,
    markAsUnread,
    archive,
    unarchive,
    markAllAsRead,
    archiveRead,
  }
}
