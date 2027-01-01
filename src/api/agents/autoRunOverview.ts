/**
 * 自动干活概览：`GET /workspaces/<wid>/auto-run/overview`。
 *
 * 回答两个问题：哪些 Agent 真在自动干活（活跃租约数），以及它们最近一次
 * 派发失败被哪道门挡下（含可读标签与下一步动作），外加「状态在干但没人持有
 * 租约」的孤儿任务数。
 */
import { apiClient } from '../client/index.js'

export interface AutoRunBlock {
  gate: string | null
  gate_label: string | null
  hint: string
  detail: Record<string, unknown>
  task_id: number | null
  project_id: number | null
  agent_id: number | null
  occurred_at: string | null
}

export interface AutoRunAgentOverview {
  agent_id: number
  name: string
  display_name: string
  status: string
  presence: 'online' | 'offline' | 'unknown' | string
  runner_enabled: boolean
  auto_run_enabled: boolean
  active_leases: number
  allowed_project_ids: number[]
  last_block: AutoRunBlock | null
  /**
   * `last_block.gate_label` 的平铺版本（无阻断时为 null），
   * 方便表格/纯文本消费方直接读一行原因。
   */
  last_block_reason?: string | null
}

export interface AutoRunOrphanTask {
  task_id: number
  title: string
  project_id: number | null
}

export interface AutoRunOverview {
  workspace_id: number
  enabled_agents: AutoRunAgentOverview[]
  enabled_agent_count: number
  active_agent_count: number
  orphan_todos: number
  orphan_todo_items: AutoRunOrphanTask[]
  workspace_last_block: AutoRunBlock | null
  generated_at: string
}

export class AgentAutoRunApi {
  async getOverview(workspaceId: number) {
    return apiClient.get<AutoRunOverview>(`/workspaces/${workspaceId}/auto-run/overview`)
  }
}

export const agentAutoRunApi = new AgentAutoRunApi()
