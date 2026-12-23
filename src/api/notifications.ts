import { apiClient } from './client'
import type {
  NotificationEventCatalogResponse,
  NotificationListResponse,
  NotificationUnreadCountResponse,
} from './notificationTypes'

export interface NotificationListParams {
  unreadOnly?: boolean
  category?: string
  level?: string
  includeArchived?: boolean
  page?: number
  perPage?: number
}

export class NotificationsApi {
  async listNotifications(params?: NotificationListParams) {
    const query = new URLSearchParams()
    if (params?.unreadOnly) query.set('unread_only', 'true')
    if (params?.category) query.set('category', params.category)
    if (params?.level) query.set('level', params.level)
    if (params?.includeArchived) query.set('include_archived', 'true')
    if (params?.page) query.set('page', String(params.page))
    if (params?.perPage) query.set('per_page', String(params.perPage))
    const qs = query.toString()
    return apiClient.get<NotificationListResponse>(`/notifications${qs ? `?${qs}` : ''}`)
  }

  async getUnreadCount() {
    return apiClient.get<NotificationUnreadCountResponse>('/notifications/unread-count')
  }

  async markAsRead(notificationId: number) {
    return apiClient.post(`/notifications/${notificationId}/read`)
  }

  async markAsUnread(notificationId: number) {
    return apiClient.post(`/notifications/${notificationId}/unread`)
  }

  async archiveNotification(notificationId: number) {
    return apiClient.post(`/notifications/${notificationId}/archive`)
  }

  async unarchiveNotification(notificationId: number) {
    return apiClient.post(`/notifications/${notificationId}/unarchive`)
  }

  async markAllAsRead() {
    return apiClient.post('/notifications/read-all')
  }

  async archiveRead() {
    return apiClient.post('/notifications/archive-read')
  }

  async getEventCatalog() {
    return apiClient.get<NotificationEventCatalogResponse>('/notifications/notification-event-catalog')
  }
}

export const notificationsApi = new NotificationsApi()
