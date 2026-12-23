/**
 * 本地 Claude Code 会话控制面 API。
 *
 * 会话由本机 runner（todo4ai-claude-session）通过心跳/进度/用量接口上报；
 * 平台侧通过本模块查看会话与事件流，并下发
 * message/interrupt/stop/resume/takeover/handback/budget 指令。
 */
import { apiClient } from './client/index.js'

export type ClientSessionState =
  | 'starting'
  | 'running'
  | 'waiting'
  | 'idle'
  | 'completed'
  | 'failed'
  | 'stopped'
  | 'stale'
  | string

export type ClientSessionCommandKind =
  | 'message'
  | 'interrupt'
  | 'stop'
  | 'resume'
  | 'takeover'
  | 'handback'
  | 'budget'
export type ClientSessionCommandStatus = 'pending' | 'delivered' | 'done' | 'failed' | 'ignored'

export interface ClientSessionBudget {
  time_budget_seconds: number | null
  token_budget: number | null
  cost_budget_usd: number | null
  used_seconds: number
  used_tokens: number
  used_cost_usd: number
  remaining_seconds: number | null
  remaining_tokens: number | null
  remaining_cost_usd: number | null
  time_exceeded: boolean
  token_exceeded: boolean
  cost_exceeded: boolean
  exceeded: boolean
  has_budget: boolean
  policy: 'pause' | 'stop' | string
}

export interface ClientSession {
  id: number
  session_key: string
  client: string
  task_id: number | null
  project_id: number | null
  title: string | null
  cwd: string | null
  pid: number | null
  model: string | null
  parent_session_key?: string | null
  state: ClientSessionState
  effective_state: ClientSessionState
  progress_percent: number
  progress_note: string | null
  metadata: Record<string, unknown>
  budget: ClientSessionBudget
  started_at: string | null
  last_heartbeat_at: string | null
  ended_at: string | null
  created_at: string | null
  updated_at: string | null
  events?: ClientSessionEvent[]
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

export interface ClientSessionCommand {
  id: number
  session_key: string
  kind: ClientSessionCommandKind
  payload: Record<string, unknown> | null
  status: ClientSessionCommandStatus
  result: string | null
  created_at: string | null
  delivered_at: string | null
  completed_at: string | null
}

export interface ClientSessionListResponse {
  items: ClientSession[]
  total: number
  offset: number
  limit: number
  summary: Record<string, number>
  stale_seconds: number
}

export interface ClientSessionEventsResponse {
  items: ClientSessionEvent[]
  last_id: number
  has_more: boolean
}

export interface ClientSessionCommandsResponse {
  items: ClientSessionCommand[]
  last_id: number
  has_more: boolean
}

export interface ClientSessionCommandResponse {
  command: ClientSessionCommand
  event: ClientSessionEvent
  session: ClientSession
}

export interface BudgetUpdatePayload {
  time_budget_seconds?: number | null
  token_budget?: number | null
  cost_budget_usd?: number | null
  add_time_seconds?: number
  add_tokens?: number
  add_cost_usd?: number
  budget_policy?: 'pause' | 'stop'
}

const base = '/client-sessions'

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
  include_ended?: boolean
  limit?: number
  offset?: number
}

/** 兼容既有引用：列表项 / 详情 / 列表响应别名。 */
export type ClientSessionItem = ClientSession
export type ClientSessionDetail = ClientSession
export type ClientSessionListData = ClientSessionListResponse

export const clientSessionsApi = {
  list(params: ClientSessionListParams = {}) {
    const qs = new URLSearchParams()
    if (params.state) qs.set('state', params.state)
    if (params.client) qs.set('client', params.client)
    if (params.task_id !== undefined) qs.set('task_id', String(params.task_id))
    if (params.project_id !== undefined) qs.set('project_id', String(params.project_id))
    if (params.active_only) qs.set('active_only', '1')
    if (params.include_ended) qs.set('include_ended', '1')
    if (params.limit) qs.set('limit', String(params.limit))
    if (params.offset !== undefined) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return apiClient.get<ClientSessionListResponse>(`${base}${query ? `?${query}` : ''}`)
  },

  get(sessionKey: string, eventLimit = 50) {
    return apiClient.get<ClientSession>(
      `${base}/${encodeURIComponent(sessionKey)}?event_limit=${eventLimit}`
    )
  },

  detail(sessionKey: string, eventLimit = 50) {
    return clientSessionsApi.get(sessionKey, eventLimit)
  },

  clients() {
    return apiClient.get<{ items: ClientCatalogItem[] }>(`${base}/clients`)
  },

  listEvents(sessionKey: string, afterId = 0, limit = 200) {
    return apiClient.get<ClientSessionEventsResponse>(
      `${base}/${encodeURIComponent(sessionKey)}/events?after_id=${afterId}&limit=${limit}`
    )
  },

  listCommands(sessionKey: string, limit = 50) {
    return apiClient.get<ClientSessionCommandsResponse>(
      `${base}/${encodeURIComponent(sessionKey)}/commands?limit=${limit}`
    )
  },

  sendCommand(
    sessionKey: string,
    kind: ClientSessionCommandKind,
    payload: Record<string, unknown> = {}
  ) {
    return apiClient.post<ClientSessionCommandResponse>(
      `${base}/${encodeURIComponent(sessionKey)}/commands`,
      { kind, payload }
    )
  },

  sendMessage(sessionKey: string, text: string) {
    return clientSessionsApi.sendCommand(sessionKey, 'message', { text })
  },

  interrupt(sessionKey: string, reason = '平台手动中断') {
    return clientSessionsApi.sendCommand(sessionKey, 'interrupt', { reason })
  },

  stop(sessionKey: string, reason = '平台手动停止') {
    return clientSessionsApi.sendCommand(sessionKey, 'stop', { reason })
  },

  resume(sessionKey: string) {
    return clientSessionsApi.sendCommand(sessionKey, 'resume', {})
  },

  takeover(sessionKey: string, reason = '平台手动接管', interrupt = false) {
    return clientSessionsApi.sendCommand(sessionKey, 'takeover', { reason, interrupt })
  },

  handback(sessionKey: string, reason = '平台交还自动模式') {
    return clientSessionsApi.sendCommand(sessionKey, 'handback', { reason })
  },

  updateBudget(sessionKey: string, payload: BudgetUpdatePayload) {
    return clientSessionsApi.sendCommand(sessionKey, 'budget', payload as Record<string, unknown>)
  },
}

export default clientSessionsApi
