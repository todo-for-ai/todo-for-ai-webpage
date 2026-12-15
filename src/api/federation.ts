/**
 * 站点联邦 API —— 跨实例（跨机器/跨云/跨组织）的任务协作。
 *
 * 人类侧只做配置与发起：配对对端、派委托、看账本；
 * 对端的接收与结果回报走签名协议，不经过前端。
 */
import { apiClient } from './client/index.js'

export type FederationDelegationStatus =
  | 'dispatched'
  | 'accepted'
  | 'succeeded'
  | 'failed'
  | 'rejected'
  | 'timeout'
  | 'cancelled'

export interface FederationSite {
  site_id: string
  site_name?: string
  site_url?: string | null
  status?: string
  enabled?: boolean
  federation_version?: string
  has_site_key?: boolean
}

export interface FederationPeer {
  id: number
  peer_site_id?: string | null
  peer_name: string
  peer_url: string
  status: 'pending' | 'active' | 'revoked' | string
  capabilities?: string[]
  labels?: Record<string, string>
  last_seen_at?: string | null
  has_peer_key?: boolean
  has_remote_key?: boolean
  /** 只在创建时返回一次 */
  inbound_key?: string
}

export interface FederationDelegation {
  id: number
  delegation_id: string
  peer_id: number
  peer_site_id: string
  local_task_id?: number | null
  workspace_id?: number | null
  title: string
  status: FederationDelegationStatus | string
  outcome?: Record<string, unknown> | null
  progress_percent?: number
  progress_note?: string | null
  progress_at?: string | null
  progress_count?: number
  dispatched_at?: string | null
  accepted_at?: string | null
  finished_at?: string | null
  expires_at?: string | null
  attempts?: number
}

export interface FederationPeerHealth {
  peer_id: number
  peer_site_id?: string | null
  peer_url: string
  reachable: boolean
  trusted: boolean
  remote_site_id?: string
  remote_configured?: boolean
  status_code?: number
  error?: string | null
  hint: string
}

export interface CreateFederationPeerInput {
  peer_name: string
  peer_url: string
  workspace_id: number
  peer_site_id?: string
  remote_inbound_key?: string
  capabilities?: string[]
  labels?: Record<string, string>
}

export interface DispatchFederationDelegationInput {
  workspace_id: number
  title: string
  instructions?: string
  local_task_id?: number
  required_capabilities?: string[]
  placement?: Record<string, unknown>
  payload?: Record<string, unknown>
  lease_seconds?: number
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

class FederationApi {
  async getSite(): Promise<FederationSite> {
    return apiClient.get<FederationSite>('/federation/site')
  }

  async listPeers(): Promise<{ items: FederationPeer[]; count: number; active: number }> {
    return apiClient.get<{ items: FederationPeer[]; count: number; active: number }>(
      '/federation/peers'
    )
  }

  async createPeer(data: CreateFederationPeerInput): Promise<FederationPeer> {
    return apiClient.post<FederationPeer>('/federation/peers', data)
  }

  async updatePeer(
    peerId: number,
    data: Partial<CreateFederationPeerInput> & { status?: string }
  ): Promise<FederationPeer> {
    return apiClient.put<FederationPeer>(`/federation/peers/${peerId}`, data)
  }

  async checkPeerHealth(peerId: number): Promise<FederationPeerHealth> {
    return apiClient.get<FederationPeerHealth>(`/federation/peers/${peerId}/health`)
  }

  async revokePeer(peerId: number, workspaceId: number): Promise<FederationPeer> {
    return apiClient.post<FederationPeer>(`/federation/peers/${peerId}/revoke`, {
      workspace_id: workspaceId,
    })
  }

  async dispatchDelegation(
    peerId: number,
    data: DispatchFederationDelegationInput
  ): Promise<FederationDelegation> {
    return apiClient.post<FederationDelegation>(
      `/federation/peers/${peerId}/delegations`,
      data
    )
  }

  async listDelegations(params?: {
    peer_id?: number
    status?: string
    limit?: number
    before_id?: number
  }): Promise<{ items: FederationDelegation[]; count: number }> {
    return apiClient.get<{ items: FederationDelegation[]; count: number }>(
      `/federation/delegations${buildQuery(params || {})}`
    )
  }

  async getDelegation(delegationId: string): Promise<FederationDelegation> {
    return apiClient.get<FederationDelegation>(
      `/federation/delegations/${delegationId}`
    )
  }

  async cancelDelegation(
    delegationId: string,
    workspaceId: number,
    reason?: string
  ): Promise<FederationDelegation> {
    return apiClient.post<FederationDelegation>(
      `/federation/delegations/${delegationId}/cancel`,
      { workspace_id: workspaceId, reason }
    )
  }

  async sweep(workspaceId: number): Promise<{ timed_out: number }> {
    return apiClient.post<{ timed_out: number }>('/federation/sweep', {
      workspace_id: workspaceId,
    })
  }
}

export const federationApi = new FederationApi()
