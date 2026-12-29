import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const { useDashboardData, workbenchRender } = vi.hoisted(() => ({
  useDashboardData: vi.fn(),
  workbenchRender: vi.fn(),
}))

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  // Dashboard 的区块标题挂了 <Tips term="agent">，Tips 内部会解构 tc，mock 必须一并提供
  usePageTranslation: () => ({ pageTitle: '仪表板', tp: (k: string) => k, tc: (k: string) => `glossary:${k}` }),
}))
vi.mock('../../../src/pages/dashboard/WorkbenchShell', () => ({
  default: () => { workbenchRender(); return null },
}))
vi.mock('../../../src/pages/dashboard/useDashboardData', () => ({ useDashboardData }))

// 展开后才会挂载的运营指标卡片：以空组件替代，聚焦验证挂载时机
vi.mock('../../../src/pages/dashboard/AgentStatsRow', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/CollabOverviewRow', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/OrgAgentStatsRow', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/TopOrganizationsRow', () => ({ default: () => null }))
vi.mock('../../../src/components/ActivityHeatmap', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/CollaborationMetricsCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/CollabGraphCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/UnifiedTrendCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/AgentMonitorCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/SandboxMonitorCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/ExperiencesSection', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/TaskAnalyticsSection', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/LlmUsageSection', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/AgentAnalyticsSection', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/ConflictSection', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/SecurityEventsCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/OrchestrationCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/DashboardModals', () => ({ default: () => null }))

import Dashboard from '../../../src/pages/Dashboard'

const noop = vi.fn()

const mockDashboardData = () => ({
  tp: (k: string) => k,
  loading: false,
  owned: {}, participated: {}, stats: null, orgSummary: {}, topOrganizations: [],
  collabMetrics: null, collabLoading: false, collabDays: 7,
  setCollabDays: noop, loadCollabMetrics: noop,
  collabGraph: null, collabGraphLoading: false, collabSvgRef: { current: null },
  collabSummary: null, exportCollabGraph: noop, exportCollabGraphPng: noop, exportCollabGraphSvg: noop,
  forceLinkDistance: 1, forceRepulsion: 1, graphKinds: [], graphLayout: 'circular', graphMinCount: null,
  graphResetKey: 0, graphSearch: '', graphShowLabels: false, graphWindow: '30', loadCollabDetail: noop,
  setForceLinkDistance: noop, setForceRepulsion: noop, setGraphFullscreen: noop, setGraphKinds: noop,
  setGraphLayout: noop, setGraphMinCount: noop, setGraphResetKey: noop, setGraphSearch: noop,
  setGraphShowLabels: noop, setGraphWindow: noop,
  orchDailyTrend: null, securityTrend: null, trendEventType: '', trendSeverity: '', trendWindow: '30',
  unifiedSecTrend: null, setTrendEventType: noop, setTrendSeverity: noop, setTrendWindow: noop,
  monitorData: null, monitorLoading: false, monitorHours: 24, setMonitorHours: noop, loadMonitorData: noop,
  sandboxData: null, sandboxLoading: false, sandboxViolationTrend: null, sandboxViolationsByAgent: null,
  sandboxTemplateUsage: null, loadSandboxData: noop,
  securityEvents: [], securityLoading: false, securityByAgent: null, securityFilter: '', securitySeverity: '',
  securitySearch: '', exporting: false, setSecurityFilter: noop, setSecuritySeverity: noop,
  setSecuritySearch: noop, setSecuritySince: noop, setSecurityUntil: noop,
  exportSecurityEvents: noop, loadSecurityEvents: noop, setEventDetail: noop,
  orchestration: null, orchestratorStatus: null, orchestrationLoading: false, runOrchestration: noop, openHistory: noop,
  collabDetail: null, setCollabDetail: noop, collabDetailGraph: null, eventDetail: null,
  graphFullscreen: false, graphFullscreenSize: 720, historyData: null, historyFilter: '',
  historyLoading: false, historyOpen: false, setHistoryFilter: noop, setHistoryOpen: noop,
  loadOrchestratorHistory: noop, navigate: noop, formatDateTime: noop,
})

describe('Dashboard 折叠区懒挂载', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useDashboardData.mockReturnValue(mockDashboardData() as never)
  })

  afterEach(() => {
    document.title = 'Todo for AI'
  })

  it('首屏只挂载工作台并设置标题，展开运营指标后才调用 useDashboardData', async () => {
    render(<Dashboard />)
    expect(workbenchRender).toHaveBeenCalledTimes(1)
    expect(useDashboardData).not.toHaveBeenCalled()
    expect(document.title).toBe('仪表板 - Todo for AI')

    const header = screen.getByText('平台运营指标（点开查看全量统计）')
    fireEvent.click(header)
    await waitFor(() => expect(useDashboardData).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText('sections.ownedScope')).toBeTruthy())

    // 收起再展开不会重复挂载（折叠面板保留已渲染内容）
    fireEvent.click(header)
    fireEvent.click(header)
    expect(useDashboardData).toHaveBeenCalledTimes(1)
  })
})
