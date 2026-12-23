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

describe('分析/工作流/核心/经验/维护/消息接口路径与最新后端路由一致', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('29 个 Agent 分析接口不再带 /analytics 前缀', async () => {
    const calls: Array<[() => Promise<unknown>, string]> = [
      [() => agentsApi.getAgentProductivity(7, 5), '/agents/productivity?days=7&limit=5'],
      [() => agentsApi.getAgentRunResourceUsage(7, 5), '/agents/run-resource-usage?days=7&limit=5'],
      [() => agentsApi.getAgentProductivityWeeklyComparison(5), '/agents/productivity/weekly-comparison?limit=5'],
      [() => agentsApi.getAgentProductivityTrend(7), '/agents/productivity/trend?days=7'],
      [() => agentsApi.getAgentProductivityAlerts(), '/agents/productivity/alerts'],
      [() => agentsApi.getAgentProductivityByKind(7), '/agents/productivity/by-kind?days=7'],
      [() => agentsApi.getAgentProductivityHourlyHeatmap(7, 5), '/agents/productivity/hourly-heatmap?days=7&limit=5'],
      [() => agentsApi.getAgentProductivityCalendarHeatmap(7, 5), '/agents/productivity/calendar-heatmap?days=7&limit=5'],
      [() => agentsApi.getAgentFailureReasons(7, 5), '/agents/failure-reasons?days=7&limit=5'],
      [() => agentsApi.getAgentFailureErrorPatterns(7, 5, 10), '/agents/failure-error-patterns?days=7&limit=5&prefix_len=10'],
      [() => agentsApi.getAgentCapabilityGapAnalysis(5, 0.4), '/agents/capability-gap-analysis?limit=5&min_confidence=0.4'],
      [() => agentsApi.getCollaborationGraphTimeline(7, 'hour', 5), '/agents/collaboration-graph-timeline?days=7&bucket=hour&limit=5'],
      [() => agentsApi.getTaskAllocationFairness(7), '/agents/task-allocation-fairness?days=7'],
      [() => agentsApi.getAgentRunResourceTrend(7, 5), '/agents/run-resource-trend?days=7&limit=5'],
      [() => agentsApi.getAgentSkillMatching(5), '/agents/skill-matching?limit=5'],
      [() => agentsApi.getAgentTaskHandoffStats(7, 5), '/agents/task-handoff-stats?days=7&limit=5'],
      [() => agentsApi.getChannelActivityTrend(7, 5), '/agents/channels/activity-trend?days=7&limit=5'],
      [() => agentsApi.getAgentWorkloadForecast(7, 3, 5), '/agents/workload-forecast?days=7&horizon=3&limit=5'],
      [() => agentsApi.getKnowledgePropagationNetwork(7, 5), '/agents/knowledge-propagation-network?days=7&limit=5'],
      [() => agentsApi.getProtocolDecisionLatency(7), '/agents/protocol-decision-latency?days=7'],
      [() => agentsApi.getAgentSpecializationEvolution(4, 5), '/agents/specialization-evolution?weeks=4&limit=5'],
      [() => agentsApi.getAgentCrossProjectEfficiency(7, 5), '/agents/cross-project-efficiency?days=7&limit=5'],
      [() => agentsApi.getAgentCapabilitySupplyDemand(5), '/agents/capability-supply-demand?limit=5'],
      [() => agentsApi.getAgentIdleRanking(5), '/agents/idle-ranking?limit=5'],
      [() => agentsApi.getConflictsSandboxCorrelation(7, 2), '/agents/conflicts/sandbox-correlation?days=7&window_hours=2'],
      [() => agentsApi.getAgentHealth(7), '/agents/health?days=7'],
      [() => agentsApi.getAgentHealthTrend(7, 3), '/agents/health/trend?days=7&agent_id=3'],
      [() => agentsApi.getAgentHealthStateTransitions(7), '/agents/health/state-transitions?days=7'],
      [() => agentsApi.getAgentHealthAlerts({}), '/agents/health/alerts'],
    ]
    for (const [call, expected] of calls) {
      await call()
      expect(apiClient.get).toHaveBeenLastCalledWith(expected)
    }
    await agentsApi.getAgentCollaborators(3, { limit: 5 })
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/3/collaborators?limit=5')
    await agentsApi.getCollaborationGraph({ limit: 5 })
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/collaboration-graph?limit=5')
  })

  it('工作流分析/启动/触发/回滚/diff 路由与方法', async () => {
    apiClient.get.mockResolvedValueOnce({
      steps: [{ step_key: 'build', buckets: [{ range: '0-10s', count: 2 }], total: 2 }],
      days: 30,
    })
    const hist = await agentsApi.getWorkflowStepDurationHistogram(10)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-duration-histogram?limit=10')
    expect(hist.steps[0].buckets[0]).toEqual({ range: '0-10s', count: 2 })

    await agentsApi.getWorkflowStepStats(10)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-stats?limit=10')
    await agentsApi.getWorkflowRunDurationPercentiles(7)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/run-duration-percentiles?days=7')
    await agentsApi.getWorkflowStepFailureRate(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-failure-rate?days=7&limit=5')
    await agentsApi.getWorkflowStepCofailureMatrix(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-cofailure-matrix?days=7&limit=5')
    await agentsApi.getWorkflowStepRetryTopology(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-retry-topology?days=7&limit=5')
    await agentsApi.getWorkflowStepHourlyDistribution(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-hourly-distribution?days=7&limit=5')
    await agentsApi.getWorkflowFailedStepsByDuration(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/failed-steps/by-duration?days=7&limit=5')
    await agentsApi.getWorkflowRunTrend(7)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/run-trend?days=7')
    await agentsApi.getWorkflowSuccessRateByWorkflow(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/success-rate-by-workflow?days=7&limit=5')
    await agentsApi.getWorkflowFailureCorrelation(7, 2)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/failure-correlation?days=7&window_hours=2')
    await agentsApi.getWorkflowFailureCorrelationByStep(7, 2)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/failure-correlation-by-step?days=7&window_hours=2')
    await agentsApi.getWorkflowStepDependencyBottleneck(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-dependency-bottleneck?days=7&limit=5')
    await agentsApi.getWorkflowSimilarityMatrix(7, 5, 10)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/similarity-matrix?days=7&limit=5&max_runs=10')
    await agentsApi.getStepDurationHistogram(7)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-duration-histogram?days=7')
    await agentsApi.getWorkflowStepBottleneckTimeline(7, 5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/step-bottleneck-timeline?days=7&limit=5')
    await agentsApi.getWorkflowStructuralComplexity(5)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/structural-complexity?limit=5')

    await agentsApi.launchWorkflow(3, { project_id: 1 })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/workflows/3/runs', { project_id: 1 })
    await agentsApi.fireDueTriggers()
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/fire-triggers')
    await agentsApi.rollbackWorkflow(3, 2)
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/workflows/3/rollback', { version: 2 })
    await agentsApi.diffWorkflowVersions(3, 1, 2)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/workflows/3/diff/1/2')
  })

  it('核心接口：dispatch policy / notifications / shared-context PUT', async () => {
    await agentsApi.getDispatchPolicy(3)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/3/dispatch/policy')
    await agentsApi.updateDispatchPolicy(3, {})
    expect(apiClient.put).toHaveBeenLastCalledWith('/agents/3/dispatch/policy', {})
    await agentsApi.getNotifications({ unread_only: true })
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/notifications?unread_only=true')
    await agentsApi.markNotificationsRead({ ids: [1] })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/notifications/read', { ids: [1] })
    await agentsApi.setSharedContext(5, { key: 'k', value: 'v' })
    expect(apiClient.put).toHaveBeenLastCalledWith('/agents/tasks/5/shared-context', { key: 'k', value: 'v' })
  })

  it('经验/跨项目/能力适配路由', async () => {
    await agentsApi.listSharedExperiences(3, { page: '1' })
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/3/experiences/shared?page=1')
    await agentsApi.decayAllExperiences({ days_threshold: 30 })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/decay-all-experiences?days_threshold=30')
    await agentsApi.suggestCapabilityAdaptation(3)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/3/adapt-capabilities')
    await agentsApi.applyCapabilityAdaptation(3, { additions: ['x'] })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/3/adapt-capabilities', { additions: ['x'] })
    await agentsApi.revokeCrossProjectAgent(3, 4)
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/cross-project/revoke', { agent_id: 3, project_id: 4 })
    await agentsApi.listAgentCrossProjects(3)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/3/cross-project')
    await agentsApi.listProjectExternalAgents(4)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/projects/4/external-agents')
    await agentsApi.discoverCrossProjectAgents()
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/cross-project/discover-agents')
    await agentsApi.findCapableAgentsCrossProject({ capabilities: 'python' })
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/cross-project/capable-agents?capabilities=python')
    await agentsApi.claimCrossProjectTask(3, 9)
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/3/claim-cross-project-task/9', {})
  })

  it('维护接口全部走 /agents/maintenance 且 health-check 为 POST', async () => {
    await agentsApi.healthCheck()
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/health-check')
    await agentsApi.escalateOverdueTasks({ overdue_after_days: 3 })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/escalate-overdue', { overdue_after_days: 3 })
    await agentsApi.markOfflineAgents()
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/mark-offline-agents')
    await agentsApi.timeoutWorkflowSteps()
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/maintenance/timeout-workflow-steps')
  })

  it('消息/项目成员路由', async () => {
    await agentsApi.broadcastMessage(3, 'hi')
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/agents/3/broadcast', { content: 'hi' })
    await agentsApi.sendAgentMessage(1, 2, { content: 'hi' })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/1/message/2', { content: 'hi' })
    await agentsApi.addDeliberationMessage(5, { agent_id: 1, content: 'x' })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/protocols/5/deliberate', { agent_id: 1, content: 'x' })
    await agentsApi.getProjectMembers(4)
    expect(apiClient.get).toHaveBeenLastCalledWith('/agents/projects/4/members')
    await agentsApi.addProjectMember(4, { user_id: 2, role: 'member' })
    expect(apiClient.post).toHaveBeenLastCalledWith('/agents/projects/4/members', { user_id: 2, role: 'member' })
    await agentsApi.updateProjectMember(4, 7, { role: 'admin' })
    expect(apiClient.put).toHaveBeenLastCalledWith('/agents/projects/4/members/7', { role: 'admin' })
    await agentsApi.removeProjectMember(4, 7)
    expect(apiClient.delete).toHaveBeenLastCalledWith('/agents/projects/4/members/7')
  })
})
