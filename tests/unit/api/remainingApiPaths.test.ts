import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiClient = vi.hoisted(() => ({
  get: vi.fn(async () => ({}) as any),
  post: vi.fn(async () => ({}) as any),
  put: vi.fn(async () => ({}) as any),
  delete: vi.fn(async () => ({}) as any),
}))
vi.mock('../../../src/api/client/index.js', () => ({ apiClient }))

import { taskReviewApi } from '../../../src/api/taskReview'
import { taskDelegationApi } from '../../../src/api/taskDelegation'
import { taskLogsApi } from '../../../src/api/taskLogs'
import { apiTokensApi } from '../../../src/api/apiTokens'
import { contextRulesApi } from '../../../src/api/contextRules'
import { projectsApi } from '../../../src/api/projects'
import { agentsApi as workspaceAgentsApi } from '../../../src/api/agents/agents'

describe('剩余接口路径与最新后端路由一致', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('任务评审待审列表走 /tasks/workspaces/:id/reviews/pending 并解析分页总数', async () => {
    apiClient.get.mockResolvedValueOnce({ items: [{ id: 1 }], pagination: { total: 7 } })
    const result = await taskReviewApi.listPending(2, 1, 10)
    expect(apiClient.get).toHaveBeenCalledWith('/tasks/workspaces/2/reviews/pending?page=1&per_page=10')
    expect(result).toEqual({ items: [{ id: 1 }], total: 7 })
    await taskReviewApi.submitReview(9, 'approve')
    expect(apiClient.post).toHaveBeenCalledWith('/tasks/9/review', { decision: 'approve', comment: undefined })
  })

  it('可委派 Agent 列表走 /tasks/workspaces/:id/delegatable-agents', async () => {
    apiClient.get.mockResolvedValueOnce([{ id: 3, name: 'a', status: 'active' }])
    const agents = await taskDelegationApi.listAgents(2)
    expect(apiClient.get).toHaveBeenCalledWith('/tasks/workspaces/2/delegatable-agents')
    expect(agents).toEqual([{ id: 3, name: 'a', status: 'active' }])
  })

  it('任务日志走 /tasks/:id/logs', async () => {
    await taskLogsApi.getLogs(5, 2, 20)
    expect(apiClient.get).toHaveBeenCalledWith('/tasks/5/logs?page=2&per_page=20')
    await taskLogsApi.addComment(5, 'hello')
    expect(apiClient.post).toHaveBeenCalledWith('/tasks/5/logs', {
      content: 'hello',
      content_type: 'text/markdown',
    })
  })

  it('API Token 列表/创建不再带尾斜杠，reveal/delete 路由正确', async () => {
    apiClient.get.mockResolvedValueOnce([{ id: 1, name: 't', created_at: '2026-01-01' }])
    const tokens = await apiTokensApi.list()
    expect(apiClient.get).toHaveBeenLastCalledWith('/api-tokens')
    expect(tokens[0].status).toBe('active')
    await apiTokensApi.create({ name: 't2' })
    expect(apiClient.post).toHaveBeenCalledWith('/api-tokens', { name: 't2' })
    apiClient.get.mockResolvedValueOnce({ token: 'x', name: 't', prefix: 'p' })
    await apiTokensApi.reveal(1)
    expect(apiClient.get).toHaveBeenLastCalledWith('/api-tokens/1/reveal')
    await apiTokensApi.delete(1)
    expect(apiClient.delete).toHaveBeenCalledWith('/api-tokens/1')
  })

  it('上下文规则与项目上下文规则走 /context-rules?project_id=', async () => {
    await contextRulesApi.getProjectContextRules(4)
    expect(apiClient.get).toHaveBeenLastCalledWith('/context-rules?project_id=4')
    await projectsApi.getProjectContextRules(4)
    expect(apiClient.get).toHaveBeenLastCalledWith('/context-rules?project_id=4')
  })

  it('项目任务列表走 /tasks?project_id= 且保留分页参数', async () => {
    await projectsApi.getProjectTasks(4, { page: 2, per_page: 15, status: 'todo' })
    expect(apiClient.get).toHaveBeenLastCalledWith('/tasks?page=2&per_page=15&status=todo&project_id=4')
  })

  it('工作区 Agent 撤销走 DELETE /workspaces/:ws/agents/:id', async () => {
    await workspaceAgentsApi.revokeAgent(2, 8)
    expect(apiClient.delete).toHaveBeenCalledWith('/workspaces/2/agents/8')
  })
})
