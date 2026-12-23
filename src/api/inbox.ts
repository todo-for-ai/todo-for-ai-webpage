import { apiClient } from './client'

export type InboxActorType = 'user' | 'agent'

export interface InboxActorSummary {
  type: InboxActorType
  id: number
  key: string
  name: string
  display_name: string
  username?: string | null
  nickname?: string | null
  full_name?: string | null
  avatar_url?: string | null
  kind?: string | null
  status?: string | null
  owner_id?: number | null
  workspace_id?: number | null
  description?: string | null
  is_personal_agent?: boolean
  is_enabled?: boolean
}

export interface InboxTaskSummary {
  id: number
  title: string
  status?: string | null
  project_id?: number | null
}

export interface InboxMessage {
  id: number
  thread_key: string
  content: string
  sender_type: InboxActorType
  sender_id: number
  sender_key: string
  sender_user_id: number | null
  sender_agent_id: number | null
  sender: InboxActorSummary
  recipient_type: InboxActorType
  recipient_id: number
  recipient_key: string
  recipient_user_id: number | null
  recipient_agent_id: number | null
  recipient: InboxActorSummary
  from_user_id: number | null
  from_agent_id: number | null
  to_user_id: number | null
  to_agent_id: number | null
  direction: 'incoming' | 'outgoing'
  is_read: boolean
  read_at?: string | null
  unread?: boolean
  is_archived?: boolean
  archived_at?: string | null
  task_id?: number | null
  task?: InboxTaskSummary | null
  metadata?: Record<string, unknown> | null
  client_message_id?: string | null
  created_at: string
  updated_at: string
}

export interface InboxPagination {
  page: number
  per_page: number
  total: number
  pages: number
  has_prev: boolean
  has_next: boolean
  prev_num?: number | null
  next_num?: number | null
}

export interface InboxMessageListResponse {
  items: InboxMessage[]
  pagination: InboxPagination
  unread_count: number
}

export interface InboxConversationItem {
  thread_key: string
  peer: InboxActorSummary
  last_message: InboxMessage
  last_message_id: number
  last_message_at: string | null
  unread_count: number
  message_count: number
}

export interface InboxConversationListResponse {
  items: InboxConversationItem[]
  pagination: InboxPagination
  unread_count: number
}

export interface InboxUnreadCountResponse {
  count: number
  threads: Array<{ thread_key: string; unread_count: number }>
}

export interface InboxPeerItem {
  actor_type: InboxActorType
  type: InboxActorType
  id: number
  key: string
  name: string
  display_name: string
  username?: string | null
  avatar_url?: string | null
  subtitle?: string
  owner_id?: number | null
  workspace_id?: number | null
  workspace_name?: string | null
  kind?: string | null
  is_personal_agent?: boolean
  description?: string | null
}

export interface InboxPeerListResponse {
  items: InboxPeerItem[]
  count: number
}

export interface InboxListMessagesParams {
  direction?: 'all' | 'incoming' | 'outgoing'
  peerUserId?: number
  peerAgentId?: number
  threadKey?: string
  taskId?: number
  unreadOnly?: boolean
  includeArchived?: boolean
  q?: string
  page?: number
  perPage?: number
}

export interface InboxSendMessagePayload {
  content: string
  to_user_id?: number
  to_agent_id?: number
  task_id?: number
  metadata?: Record<string, unknown>
  client_message_id?: string
}

export interface InboxListConversationsParams {
  includeArchived?: boolean
  page?: number
  perPage?: number
}

export interface InboxListPeersParams {
  type?: 'all' | 'user' | 'agent'
  q?: string
  limit?: number
}

export interface InboxBulkReadPayload {
  message_ids?: number[]
  peer_user_id?: number
  peer_agent_id?: number
  thread_key?: string
  all?: boolean
}

export interface InboxBulkReadResponse {
  updated: number
  unread_count: number
}

export interface InboxArchiveReadResponse {
  archived: number
  unread_count: number
}

function appendQuery(query: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null || value === '') return
  if (typeof value === 'boolean') {
    if (value) query.set(key, 'true')
    return
  }
  query.set(key, String(value))
}

export class InboxApi {
  async listMessages(params?: InboxListMessagesParams) {
    const query = new URLSearchParams()
    appendQuery(query, 'direction', params?.direction)
    appendQuery(query, 'peer_user_id', params?.peerUserId)
    appendQuery(query, 'peer_agent_id', params?.peerAgentId)
    appendQuery(query, 'thread_key', params?.threadKey)
    appendQuery(query, 'task_id', params?.taskId)
    appendQuery(query, 'unread_only', params?.unreadOnly)
    appendQuery(query, 'include_archived', params?.includeArchived)
    appendQuery(query, 'q', params?.q)
    appendQuery(query, 'page', params?.page)
    appendQuery(query, 'per_page', params?.perPage)
    const qs = query.toString()
    return apiClient.get<InboxMessageListResponse>(`/inbox/messages${qs ? `?${qs}` : ''}`)
  }

  async sendMessage(payload: InboxSendMessagePayload) {
    return apiClient.post<InboxMessage>('/inbox/messages', payload)
  }

  async getMessage(messageId: number) {
    return apiClient.get<InboxMessage>(`/inbox/messages/${messageId}`)
  }

  async markMessageRead(messageId: number, read = true) {
    return apiClient.post<InboxMessage>(`/inbox/messages/${messageId}/${read ? 'read' : 'unread'}`)
  }

  async archiveMessage(messageId: number, archived = true) {
    return apiClient.post<InboxMessage>(`/inbox/messages/${messageId}/${archived ? 'archive' : 'unarchive'}`)
  }

  async markMessagesRead(payload: InboxBulkReadPayload) {
    return apiClient.post<InboxBulkReadResponse>('/inbox/messages/read', payload)
  }

  async archiveRead() {
    return apiClient.post<InboxArchiveReadResponse>('/inbox/archive-read')
  }

  async listConversations(params?: InboxListConversationsParams) {
    const query = new URLSearchParams()
    appendQuery(query, 'include_archived', params?.includeArchived)
    appendQuery(query, 'page', params?.page)
    appendQuery(query, 'per_page', params?.perPage)
    const qs = query.toString()
    return apiClient.get<InboxConversationListResponse>(`/inbox/conversations${qs ? `?${qs}` : ''}`)
  }

  async getUnreadCount() {
    return apiClient.get<InboxUnreadCountResponse>('/inbox/unread-count')
  }

  async listPeers(params?: InboxListPeersParams) {
    const query = new URLSearchParams()
    appendQuery(query, 'type', params?.type && params.type !== 'all' ? params.type : undefined)
    appendQuery(query, 'q', params?.q)
    appendQuery(query, 'limit', params?.limit)
    const qs = query.toString()
    return apiClient.get<InboxPeerListResponse>(`/inbox/peers${qs ? `?${qs}` : ''}`)
  }
}

export const inboxApi = new InboxApi()

export function makeInboxKey(type: InboxActorType, id: number): string {
  return `${type === 'agent' ? 'a' : 'u'}:${id}`
}

/** 与后端 make_thread_key 一致：两个主体 key 按字典序拼接。 */
export function makeInboxThreadKey(keyA: string, keyB: string): string {
  return [keyA, keyB].sort().join('|')
}
