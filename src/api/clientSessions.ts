import { apiClient } from './client/index.js'

/** 客户端会话（api-server api/client_sessions.py） */

export type ClientSessionState =
  | 'starting'
  | 'running'
  | 'waiting'
  | 'idle'
  | 'completed'
  | 'failed'
  | 'stopped'
  | 'stale'

export interface ClientSessionItem {
  id: number
  session_key: string
  client: string
  task_id: number | null
  project_id: number | null
  title: string | null
  cwd: string | null
  pid: number | null
  model: string | null
  parent_session_key: string | null
  state: string
  effective_state: ClientSessionState | string
  progress_percent: number
  progress_note: string | null
  metadata: Record<string, unknown>
  started_at: string | null
  last_heartbeat_at: string | null
  ended_at: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ClientSessionEvent {
  id: number
  session_key: string
  kind: string
  message: string | null
  percent: number | null
  state: string | null
  tool_name: string | null
  tool_input: Record<string, unknown> | null
  usage: Record<string, unknown> | null
  created_at: string | null
}

export interface ClientSessionDetail extends ClientSessionItem {
  events: ClientSessionEvent[]
}

export interface ClientSessionListData {
  items: ClientSessionItem[]
  total: number
  offset: number
  limit: number
  summary: Record<string, number>
  stale_seconds: number
}

export interface ClientCatalogItem {
  key: string
  display_name: string
  aliases: string[]
  base_command: string
  capabilities: Record<string, unknown>
  session_count: number
}

export interface ClientSessionListParams {
  state?: string
  client?: string
  task_id?: number
  project_id?: number
  active_only?: boolean
  limit?: number
  offset?: number
}

function buildQuery(params: ClientSessionListParams): string {
  const query = new URLSearchParams()
  if (params.state) query.set('state', params.state)
  if (params.client) query.set('client', params.client)
  if (params.task_id !== undefined) query.set('task_id', String(params.task_id))
  if (params.project_id !== undefined) query.set('project_id', String(params.project_id))
  if (params.active_only) query.set('active_only', '1')
  if (params.limit !== undefined) query.set('limit', String(params.limit))
  if (params.offset !== undefined) query.set('offset', String(params.offset))
  const text = query.toString()
  return text ? `?${text}` : ''
}

class ClientSessionsApi {
  list(params: ClientSessionListParams = {}): Promise<ClientSessionListData> {
    return apiClient.get(`/client-sessions${buildQuery(params)}`)
  }

  detail(sessionKey: string, eventLimit = 50): Promise<ClientSessionDetail> {
    return apiClient.get(
      `/client-sessions/${encodeURIComponent(sessionKey)}?event_limit=${eventLimit}`,
    )
  }

  clients(): Promise<{ items: ClientCatalogItem[] }> {
    return apiClient.get('/client-sessions/clients')
  }
}

export const clientSessionsApi = new ClientSessionsApi()
