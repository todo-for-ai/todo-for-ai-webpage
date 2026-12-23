/**
 * API模块统一入口
 */

// API客户端 - 唯一的请求客户端
export { apiClient } from './client'

// 类型定义
export type { ApiClientConfig, PerformanceStats } from './client/types'

// API服务
export { projectsApi, type Project } from './projects'
export { tasksApi, type Task, type TaskStats } from './tasks'
export { contextRulesApi, type ContextRule } from './contextRules'
export { organizationsApi, type Organization } from './organizations'
export { organizationAgentsApi, type OrganizationAgentMember } from './organizationAgents'
export { taskLabelsApi, type TaskLabel } from './taskLabels'
export { agentsApi, agentKeysApi, agentAutomationApi, agentInsightsApi, type Agent, type AgentKey } from './agents'
export {
  projectContextApi,
  type ProjectOverview,
  type ProjectAgentOverview,
  type ProjectRunsSummary,
  type ProjectAuditEvent,
  type ProjectRepoBinding, type RepoBindingPayload,
  type PendingPRApproval,
} from './projectContext'
export { notificationsApi } from './notifications'
export { AuthAPI } from './auth'
export { llmMetricsApi, type LlmMetricsSummary } from './llmMetrics'
export { clientSessionsApi, type ClientSessionItem, type ClientSessionDetail, type ClientSessionListData } from './clientSessions'
