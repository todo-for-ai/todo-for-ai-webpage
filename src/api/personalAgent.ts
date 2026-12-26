/**
 * Personal Agent API —— 当前用户的个人代理（画像/记忆/同侪/私信/委托）。
 *
 * 所有端点都基于登录态，不需要显式传 agent_id。
 */
import { apiClient } from './client/index.js'
import { getApiBaseUrl } from '../utils/apiConfig'

export type DelegationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled'

export interface PersonalAgentOwner {
  id: number
  username: string
  name: string
  avatar_url?: string | null
}

export interface PersonalAgentAgentSummary {
  id: number
  name: string
  display_name?: string | null
  status?: string
  kind?: string
  capabilities?: string[]
}

/** 主动推送的生效视图（GET /agents/personal/push 与 /push/history 都带这个）。 */
export interface PersonalAgentPushSettings {
  /** 用户设置里的开关（≠ 实际会推；见 effective） */
  enabled: boolean
  interval_minutes: number
  /** 调度线程是否在本进程里跑着 */
  scheduler_running: boolean
  /** 真正会推 = 用户开着 且 线程在跑 */
  effective: boolean
  last_push_at?: string | null
}

/** 一条主动推送（digest 日报 / 到点提醒）。 */
export interface PersonalAgentPushHistoryItem {
  id: number
  kind: 'digest' | 'reminder' | string
  conversation_id?: number | null
  created_at?: string | null
  summary: string
  signature?: string | null
  read: boolean
}

export interface PersonalAgentPushHistory {
  items: PersonalAgentPushHistoryItem[]
  total: number
  unread: number
  push: PersonalAgentPushSettings
}

export interface PersonalAgentProfile {
  id: number
  user_id: number
  agent_id: number
  workspace_id?: number | null
  display_name?: string | null
  persona?: string | null
  language: string
  timezone?: string | null
  default_project_id?: number | null
  auto_accept_delegations: boolean
  delegation_policy?: Record<string, unknown> | null
  settings?: Record<string, unknown> | null
  is_enabled: boolean
  provisioned_at?: string | null
  created_at?: string
  updated_at?: string
  /** 首次调用自动创建时为 true */
  created?: boolean
  agent?: PersonalAgentAgentSummary
  owner?: PersonalAgentOwner
  /** 主动推送生效视图（后端 GET /agents/personal 一并返回） */
  push?: PersonalAgentPushSettings
}

export interface UpdatePersonalAgentInput {
  display_name?: string
  persona?: string
  language?: string
  timezone?: string
  default_project_id?: number | null
  auto_accept_delegations?: boolean
  delegation_policy?: Record<string, unknown> | null
  settings?: Record<string, unknown>
  is_enabled?: boolean
}

export interface PersonalAgentMemory {
  id: number
  scope_type?: string
  kind?: string
  title?: string
  content?: string
  confidence?: number
  human_edited?: boolean
  created_at?: string
  updated_at?: string
  score?: number
}

export interface PersonalAgentContextSummary {
  id: number | null
  agent_id?: number
  name?: string | null
  display_name?: string | null
  persona?: string | null
  language?: string
  timezone?: string | null
  capabilities?: string[]
  status?: string | null
  last_seen_at?: string | null
  workspace_id?: number | null
  auto_accept_delegations?: boolean
}

export interface PersonalAgentRecallHit {
  kind?: string
  title?: string
  snippet?: string
  score?: number
  scope?: string
}

export interface PersonalAgentContext {
  personal_agent: PersonalAgentContextSummary
  owner: PersonalAgentOwner
  default_project_id?: number | null
  pending_delegations: { incoming: number; outgoing: number }
  active_assignments: Array<{
    id: number
    task_id: number
    state?: string
    task?: { id: number; title?: string; status?: string }
    created_at?: string
  }>
  memories: PersonalAgentMemory[]
  memory_hits?: PersonalAgentRecallHit[]
}

export interface PersonalAgentPeer extends PersonalAgentProfile {
  owner?: PersonalAgentOwner
}

export interface PersonalAgentMessage {
  id: number
  from_user_id: number
  from_agent_id: number
  to_user_id: number
  to_agent_id: number
  task_id?: number | null
  content: string
  payload?: Record<string, unknown> | null
  read_at?: string | null
  unread: boolean
  direction?: 'incoming' | 'outgoing'
  from_agent_name?: string | null
  to_agent_name?: string | null
  created_at?: string
  task?: { id: number; title: string; status?: string }
}

export interface PersonalAgentMessagePage {
  items: PersonalAgentMessage[]
  pagination: {
    page: number
    per_page: number
    total: number
    has_prev: boolean
    has_next: boolean
  }
  unread_count: number
}

export interface PersonalAgentDelegation {
  id: number
  task_id: number
  from_user_id: number
  from_agent_id: number
  to_user_id: number
  to_agent_id: number
  status: DelegationStatus
  note?: string | null
  assignment_id?: number | null
  decided_at?: string | null
  created_at?: string
  updated_at?: string
  task?: {
    id: number
    title: string
    status?: string
    priority?: string
    project_id?: number
  }
  from_agent_name?: string | null
  to_agent_name?: string | null
}


export interface PersonalAgentToolCall {
  name: string
  arguments: Record<string, unknown>
  call_id?: string | null
  status: 'pending' | 'ok' | 'error' | string
  result?: string | null
  error?: string | null
}

/**
 * 聊天时挂上的引用（任务/链接/文件/文本）。
 *
 * 字段与后端 ``personal_agent.platform.chat_service.attachments_as_context``
 * 的识别口径一致，缺字段时按「有 task_id 当任务、有 url 当链接」推断。
 */
export interface PersonalAgentChatAttachment {
  type?: 'task' | 'link' | 'file' | 'text' | string
  kind?: string
  /** 任务引用 */
  id?: number | null
  task_id?: number | null
  title?: string | null
  status?: string | null
  /** 链接 / 文件 */
  url?: string | null
  href?: string | null
  name?: string | null
  path?: string | null
  /** 正文 / 摘录 */
  content?: string | null
  text?: string | null
}

export interface PersonalAgentChatMessage {
  id: number
  conversation_id?: number | null
  role: 'user' | 'assistant' | 'system' | 'tool' | string
  content: string
  status: 'pending' | 'done' | 'failed' | 'cancelled' | string
  tool_calls: PersonalAgentToolCall[]
  tokens_in?: number | null
  tokens_out?: number | null
  model?: string | null
  created_at?: string | null
  metadata: Record<string, unknown>
  /** 模型思考摘要（宿主/模型不提供时为 null） */
  reasoning?: string | null
}

export interface PersonalAgentConversation {
  id: number
  title?: string | null
  kind: 'chat' | 'task' | 'digest' | string
  task_id?: number | null
  project_id?: number | null
  last_message_at?: string | null
  message_count: number
  unread: number
  created_at?: string | null
  updated_at?: string | null
  metadata: Record<string, unknown>
}

export interface PersonalAgentChatReply {  conversation: PersonalAgentConversation
  user_message: PersonalAgentChatMessage
  assistant_message: PersonalAgentChatMessage
}

export interface PersonalAgentChatStatus {
  configured: boolean
  source: 'system_settings' | 'env' | string
  model?: string | null
  provider?: string | null
}

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.append(key, String(value))
    }
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

class PersonalAgentApi {
  async getMyAgent(workspaceId?: number): Promise<PersonalAgentProfile> {
    return apiClient.get<PersonalAgentProfile>(
      `/agents/personal${buildQuery({ workspace_id: workspaceId })}`
    )
  }

  async updateMyAgent(data: UpdatePersonalAgentInput): Promise<PersonalAgentProfile> {
    return apiClient.put<PersonalAgentProfile>('/agents/personal', data)
  }

  async getContext(query?: string, memoryLimit = 10): Promise<PersonalAgentContext> {
    return apiClient.get<PersonalAgentContext>(
      `/agents/personal/context${buildQuery({ query, memory_limit: memoryLimit })}`
    )
  }

  async discover(params?: {
    workspace_id?: number
    search?: string
    limit?: number
  }): Promise<{ items: PersonalAgentPeer[]; total: number }> {
    return apiClient.get<{ items: PersonalAgentPeer[]; total: number }>(
      `/agents/personal/discover${buildQuery(params || {})}`
    )
  }

  async listMemories(params?: {
    query?: string
    kind?: string
    limit?: number
  }): Promise<{ items: PersonalAgentMemory[]; total: number }> {
    return apiClient.get<{ items: PersonalAgentMemory[]; total: number }>(
      `/agents/personal/memories${buildQuery(params || {})}`
    )
  }

  async addMemory(data: {
    title: string
    content: string
    kind?: string
    confidence?: number
  }): Promise<{ created: boolean; memory: PersonalAgentMemory }> {
    return apiClient.post<{ created: boolean; memory: PersonalAgentMemory }>(
      '/agents/personal/memories',
      data
    )
  }

  async forgetMemory(memoryId: number): Promise<{ id: number; forgotten: boolean }> {
    return apiClient.delete<{ id: number; forgotten: boolean }>(
      `/agents/personal/memories/${memoryId}`
    )
  }

  /**
   * 人工纠正一条记忆：只提交传入的字段，后端会把该条标记 human_edited
   * 并重算去重键。记忆不存在/已遗忘/不属于当前账号 → 后端 404，这里透传报错。
   */
  async editMemory(
    memoryId: number,
    data: { title?: string; content?: string; kind?: string; confidence?: number }
  ): Promise<{ memory: PersonalAgentMemory }> {
    return apiClient.patch<{ memory: PersonalAgentMemory }>(
      `/agents/personal/memories/${memoryId}`,
      data
    )
  }

  async message(data: {
    content: string
    to_user_id?: number
    to_agent_id?: number
    task_id?: number
    metadata?: Record<string, unknown>
  }): Promise<{ delivered: boolean; to_agent_id: number; to_user_id: number }> {
    return apiClient.post('/agents/personal/message', data)
  }

  async listMessages(params?: {
    direction?: 'incoming' | 'outgoing' | 'all'
    peer_user_id?: number
    task_id?: number
    unread_only?: boolean
    page?: number
    per_page?: number
  }): Promise<PersonalAgentMessagePage> {
    return apiClient.get<PersonalAgentMessagePage>(
      `/agents/personal/messages${buildQuery(params || {})}`
    )
  }

  async readMessage(messageId: number): Promise<PersonalAgentMessage> {
    return apiClient.post<PersonalAgentMessage>(
      `/agents/personal/messages/${messageId}/read`
    )
  }

  async readMessages(data: {
    message_ids?: number[]
    peer_user_id?: number
    all?: boolean
  }): Promise<{ updated: number; unread_count: number }> {
    return apiClient.post<{ updated: number; unread_count: number }>(
      '/agents/personal/messages/read',
      data
    )
  }

  async createDelegation(data: {
    task_id: number
    to_user_id?: number
    to_agent_id?: number
    note?: string
  }): Promise<PersonalAgentDelegation> {
    return apiClient.post<PersonalAgentDelegation>('/agents/personal/delegations', data)
  }

  async listDelegations(params?: {
    direction?: 'incoming' | 'outgoing'
    status?: DelegationStatus
    page?: number
    per_page?: number
  }): Promise<{
    items: PersonalAgentDelegation[]
    pagination: {
      page: number
      per_page: number
      total: number
      has_prev: boolean
      has_next: boolean
    }
  }> {
    return apiClient.get(
      `/agents/personal/delegations${buildQuery(params || {})}`
    )
  }

  async decideDelegation(
    delegationId: number,
    decision: 'accept' | 'decline',
    note?: string
  ): Promise<PersonalAgentDelegation> {
    return apiClient.post<PersonalAgentDelegation>(
      `/agents/personal/delegations/${delegationId}/${decision}`,
      note ? { note } : {}
    )
  }

  async cancelDelegation(delegationId: number): Promise<PersonalAgentDelegation> {
    return apiClient.post<PersonalAgentDelegation>(
      `/agents/personal/delegations/${delegationId}/cancel`
    )
  }

  async chatStatus(): Promise<PersonalAgentChatStatus> {
    return apiClient.get<PersonalAgentChatStatus>('/agents/personal/chat/status')
  }

  async listConversations(params?: {
    kind?: string
    task_id?: number
    page?: number
    per_page?: number
  }): Promise<{
    items: PersonalAgentConversation[]
    pagination: { page: number; per_page: number; total: number; has_prev: boolean; has_next: boolean }
  }> {
    return apiClient.get(
      `/agents/personal/conversations${buildQuery(params || {})}`
    )
  }

  async createConversation(data?: {
    title?: string
    kind?: string
    task_id?: number
    project_id?: number
    metadata?: Record<string, unknown>
  }): Promise<PersonalAgentConversation> {
    return apiClient.post<PersonalAgentConversation>(
      '/agents/personal/conversations', data || {}
    )
  }

  async deleteConversation(conversationId: number): Promise<{ id: number; deleted: boolean }> {
    return apiClient.delete<{ id: number; deleted: boolean }>(
      `/agents/personal/conversations/${conversationId}`
    )
  }

  async listChatMessages(conversationId: number, params?: {
    after_id?: number
    limit?: number
  }): Promise<{ items: PersonalAgentChatMessage[]; total: number }> {
    return apiClient.get<{ items: PersonalAgentChatMessage[]; total: number }>(
      `/agents/personal/conversations/${conversationId}/messages${buildQuery(params || {})}`
    )
  }

  async chat(data: {
    text: string
    conversation_id?: number
    task_id?: number
    project_id?: number
    attachments?: PersonalAgentChatAttachment[]
    with_tools?: boolean
  }): Promise<PersonalAgentChatReply> {
    return apiClient.post<PersonalAgentChatReply>('/agents/personal/chat', data)
  }

  async digest(force = false): Promise<{ pushed: boolean } & Partial<PersonalAgentChatReply>> {
    return apiClient.post('/agents/personal/chat/digest', { force })
  }

  // ── 主动推送可观测 ─────────────────────────────────────────────
  /** 当前用户的推送生效视图（开关 / 间隔 / 线程是否在跑 / 上次推送时间）。 */
  async getPush(): Promise<PersonalAgentPushSettings> {
    return apiClient.get<PersonalAgentPushSettings>('/agents/personal/push')
  }

  /** 最近 N 条主动推送（digest 日报 + 到点提醒），只含本人的。 */
  async getPushHistory(limit = 20): Promise<PersonalAgentPushHistory> {
    return apiClient.get<PersonalAgentPushHistory>(
      `/agents/personal/push/history${buildQuery({ limit })}`
    )
  }

  /** 置读：把会话已读水位推到最新（或指定消息），清掉未读角标。 */
  async markConversationRead(
    conversationId: number,
    messageId?: number,
  ): Promise<{ conversation_id: number; last_read_message_id: number; unread: number }> {
    return apiClient.post(
      `/agents/personal/conversations/${conversationId}/read`,
      messageId === undefined ? {} : { message_id: messageId },
    )
  }

  /**
   * 流式发言（SSE over fetch）。
   *
   * EventSource 不支持 POST，所以用 fetch + ReadableStream 手动解析 SSE 帧。
   * 回调在解析过程中同步触发；``done`` 事件或流结束时 resolve。
   */
  async chatStream(
    body: {
      text: string
      conversation_id?: number
      task_id?: number
      project_id?: number
      /** 引用（任务/链接/文件/文本）：后端把它们压进 prompt 上下文 */
      attachments?: PersonalAgentChatAttachment[]
      with_tools?: boolean
    },
    handlers: {
      onDelta?: (text: string) => void
      onReasoning?: (text: string) => void
      onToolStart?: (payload: PersonalAgentToolCall) => void
      onToolResult?: (payload: PersonalAgentToolCall) => void
      onMessage?: (message: PersonalAgentChatMessage) => void
      onError?: (message: string) => void
    },
    signal?: AbortSignal,
  ): Promise<void> {
    const token = localStorage.getItem('auth_token') || localStorage.getItem('access_token') || ''
    const resp = await fetch(`${getApiBaseUrl()}/agents/personal/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal,
    })
    if (!resp.ok || !resp.body) {
      let msg = `HTTP ${resp.status}`
      try {
        msg = (await resp.json())?.message || msg
      } catch { /* 忽略非 JSON */ }
      handlers.onError?.(msg)
      return
    }
    const reader = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let sep = buffer.indexOf('\n\n')
      while (sep !== -1) {
        const frame = buffer.slice(0, sep)
        buffer = buffer.slice(sep + 2)
        let event = 'message'
        const dataLines: string[] = []
        for (const line of frame.split('\n')) {
          if (line.startsWith('event: ')) event = line.slice(7).trim()
          else if (line.startsWith('data: ')) dataLines.push(line.slice(6))
        }
        if (dataLines.length) {
          try {
            const payload = JSON.parse(dataLines.join('\n'))
            if (event === 'delta') handlers.onDelta?.(payload.text || '')
            else if (event === 'reasoning') handlers.onReasoning?.(payload.text || '')
            else if (event === 'tool_start') handlers.onToolStart?.(payload)
            else if (event === 'tool_result') handlers.onToolResult?.(payload)
            else if (event === 'message') handlers.onMessage?.(payload)
            else if (event === 'error') handlers.onError?.(payload.message || 'stream error')
          } catch {
            /* 半帧/坏帧：跳过 */
          }
        }
        sep = buffer.indexOf('\n\n')
      }
    }
  }
}

export const personalAgentApi = new PersonalAgentApi()
