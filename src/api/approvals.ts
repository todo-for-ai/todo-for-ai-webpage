/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiClient } from './client/index.js'

export interface PendingApproval {
  event_id: number
  interaction_id: string
  task_id: number
  task_title: string | null
  agent_id: string
  agent_name: string | null
  interaction_type: string
  risk_tier: string
  sensitivity_level: string
  description: string
  created_at: string
}

export interface ApprovalListResponse {
  items: PendingApproval[]
  total: number
  page: number
  per_page: number
}

export interface ApprovalStats {
  pending: number
  approved_today: number
}

class ApprovalsApi {
  async getPending(workspaceId: number, page = 1): Promise<ApprovalListResponse> {
    return await apiClient.get<ApprovalListResponse>(
      `/workspaces/${workspaceId}/approvals/pending?page=${page}`
    )
  }

  async getStats(workspaceId: number): Promise<ApprovalStats> {
    return await apiClient.get<ApprovalStats>(
      `/workspaces/${workspaceId}/approvals/stats`
    )
  }

  async approve(workspaceId: number, taskId: number, interactionId: string, reason?: string): Promise<any> {
    return await apiClient.post(
      `/workspaces/${workspaceId}/tasks/${taskId}/interactions/${interactionId}/approval`,
      { decision: 'approved', reason: reason || '' }
    )
  }

  async reject(workspaceId: number, taskId: number, interactionId: string, reason: string): Promise<any> {
    return await apiClient.post(
      `/workspaces/${workspaceId}/tasks/${taskId}/interactions/${interactionId}/approval`,
      { decision: 'rejected', reason }
    )
  }

  /** 预算超支审批：批准可追加额度并让任务恢复派发；拒绝保持暂停。 */
  async decideBudgetApproval(
    workspaceId: number,
    interactionId: string,
    payload: {
      decision: 'approved' | 'rejected'
      extra_tokens?: number
      extra_seconds?: number
      clear_limit?: boolean
      note?: string
    }
  ): Promise<any> {
    return await apiClient.post(
      `/workspaces/${workspaceId}/budget-approvals/${interactionId}/decide`,
      payload
    )
  }
}

export const approvalsApi = new ApprovalsApi()
