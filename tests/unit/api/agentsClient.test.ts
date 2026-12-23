import { describe, expect, it, vi, beforeEach } from 'vitest'

const apiClient = vi.hoisted(() => ({
  get: vi.fn(async () => ({})),
  getText: vi.fn(async () => ''),
  post: vi.fn(async () => ({})),
  put: vi.fn(async () => ({})),
  delete: vi.fn(async () => ({})),
  upload: vi.fn(async () => ({})),
}))
vi.mock('../../../src/api/client/index.js', () => ({ apiClient }))

import { agentsApi, type AgentsApi } from '../../../src/api/agents'
import { agentsApi as agentsApiAgain } from '../../../src/api/agents/agents-client'

describe('agents-client 聚合客户端', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('单例身份：两种导入路径拿到同一实例', () => {
    expect(agentsApiAgain).toBe(agentsApi)
  })

  it('七组方法域的代表性方法全部挂载', () => {
    const required: Array<keyof AgentsApi> = [
      'getAgents',
      'getWorkingSchedule',
      'getConflictsDashboard',
      'getSecurityEvents',
      'listOrchestratorHistory',
      'getCollaborationGraph',
      'listAgentExperiences',
    ] as never
    for (const m of required) {
      expect(typeof agentsApi[m]).toBe('function')
    }
  })

  it.each([
    ['getAgents', []] as const,
    ['getAgent', [1]] as const,
    ['getWorkingSchedule', [1]] as const,
    ['heartbeatAgent', [1]] as const,
    ['getConflictsDashboard', []] as const,
    ['getSecurityEvents', [{}]] as const,
    ['listOrchestratorHistory', [{}]] as const,
    ['getCollaborationGraph', [undefined]] as const,
  ])('%s 委派到 apiClient（真实工厂链路）', async (method, args) => {
    const before = (apiClient.get.mock.calls.length +
      apiClient.post.mock.calls.length +
      apiClient.put.mock.calls.length +
      apiClient.delete.mock.calls.length)
    await (agentsApi as never as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
    const after = (apiClient.get.mock.calls.length +
      apiClient.post.mock.calls.length +
      apiClient.put.mock.calls.length +
      apiClient.delete.mock.calls.length)
    expect(after).toBeGreaterThan(before)
  })
})

describe('看板/沙箱/安全/编排接口路径与后端路由一致', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiClient.getText.mockResolvedValue('severity,agent\nhigh,\n')
  })

  it('协作指标走 /agents/dashboard/metrics', async () => {
    await agentsApi.getCollaborationMetrics({ days: 7 })
    expect(apiClient.get).toHaveBeenCalledWith('/agents/dashboard/metrics?days=7')
  })

  it('沙箱看板与统计路由', async () => {
    await agentsApi.getSandboxDashboard()
    await agentsApi.getSandboxViolationTrend(14)
    await agentsApi.getSandboxViolationsByAgent(14, 5)
    await agentsApi.getSandboxTemplateUsage()
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/agents/sandboxes/dashboard')
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/agents/sandboxes/violation-trend?days=14')
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/agents/sandboxes/violations-by-agent?days=14&limit=5')
    expect(apiClient.get).toHaveBeenNthCalledWith(4, '/agents/sandboxes/template-usage')
  })

  it('沙箱绑定与执行生命周期路由及请求体', async () => {
    await agentsApi.bindAgentSandbox(3, 9)
    await agentsApi.getSandboxExecution(11)
    await agentsApi.completeSandboxExecution(11, { output_summary: 'ok' })
    await agentsApi.revokeSandboxExecution(11)
    await agentsApi.reportSandboxViolation(11, { violation_type: 'escape' })
    expect(apiClient.post).toHaveBeenNthCalledWith(1, '/agents/3/sandbox/bind', { sandbox_id: 9 })
    expect(apiClient.get).toHaveBeenCalledWith('/agents/executions/11')
    expect(apiClient.post).toHaveBeenNthCalledWith(2, '/agents/executions/11/complete', { output_summary: 'ok' })
    expect(apiClient.post).toHaveBeenNthCalledWith(3, '/agents/executions/11/revoke')
    expect(apiClient.post).toHaveBeenNthCalledWith(4, '/agents/executions/11/violation', { violation_type: 'escape' })
  })

  it('步骤运行时覆盖使用 PUT /override 并兼容两种调用体', async () => {
    await agentsApi.setStepRuntimeOverride(5, 'build', { timeout_seconds: 60 })
    expect(apiClient.put).toHaveBeenNthCalledWith(
      1,
      '/agents/workflow-runs/5/steps/build/override',
      { overrides: { timeout_seconds: 60 }, merge: true },
    )
    await agentsApi.setStepRuntimeOverride(5, 'build', { overrides: { retry_count: 2 }, merge: false })
    expect(apiClient.put).toHaveBeenNthCalledWith(
      2,
      '/agents/workflow-runs/5/steps/build/override',
      { overrides: { retry_count: 2 }, merge: false },
    )
    await agentsApi.clearStepRuntimeOverride(5, 'build')
    expect(apiClient.delete).toHaveBeenCalledWith('/agents/workflow-runs/5/steps/build/override')
  })

  it('冲突分析路由与自动解决维护接口', async () => {
    await agentsApi.getConflictsTrend(7)
    await agentsApi.getConflictsByAgent(4)
    await agentsApi.getConflictsStrategyStats()
    await agentsApi.autoResolveConflicts()
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/agents/conflicts/trend?days=7')
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/agents/conflicts/by-agent?limit=4')
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/agents/conflicts/strategy-stats')
    expect(apiClient.post).toHaveBeenCalledWith('/agents/maintenance/auto-resolve-conflicts')
  })

  it('安全事件列表/趋势/导出路由，导出走原始文本', async () => {
    const csv = await agentsApi.exportSecurityEvents({ severity: 'high' })
    expect(csv).toBe('severity,agent\nhigh,\n')
    expect(apiClient.getText).toHaveBeenCalledWith('/agents/security/events/export?format=csv&severity=high')
    await agentsApi.getSecurityEvents({ severity: 'high', per_page: 20 })
    await agentsApi.getSecurityEventsDailyTrend({ days: 7 })
    await agentsApi.getSecurityEventsByAgent({ days: 7, limit: 5 })
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/agents/security/events?severity=high&per_page=20')
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/agents/security/events/daily-trend?days=7')
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/agents/security/events/by-agent?days=7&limit=5')
  })

  it('编排与编排器路由位于 /agents/maintenance 下', async () => {
    await agentsApi.orchestrate()
    await agentsApi.getOrchestratorStatus()
    await agentsApi.listOrchestratorHistory({ limit: 30 })
    await agentsApi.getOrchestratorDailyTrend({ triggered_by: 'manual' })
    expect(apiClient.post).toHaveBeenCalledWith('/agents/maintenance/orchestrate')
    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/agents/maintenance/orchestrator/status')
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/agents/maintenance/orchestrator/history?limit=30')
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/agents/maintenance/orchestrator/daily-trend?triggered_by=manual')
  })
})
