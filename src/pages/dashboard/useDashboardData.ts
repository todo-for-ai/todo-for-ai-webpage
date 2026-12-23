import { useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import { useCollaborationSSE } from '../../hooks/useCollaborationSSE'
import { formatDate, getStatusColor } from './dashboardFormatters'
import { useDashboardStats } from './hooks/useDashboardStats'
import { useCollabMetricsPanel } from './hooks/useCollabMetricsPanel'
import { useAgentMonitorPanel } from './hooks/useAgentMonitorPanel'
import { useSecurityPanel } from './hooks/useSecurityPanel'
import { useUnifiedTrendPanel } from './hooks/useUnifiedTrendPanel'
import { useCollabGraphPanel } from './hooks/useCollabGraphPanel'
import { useOrchestrationPanel } from './hooks/useOrchestrationPanel'
import { useAdvancedAnalytics } from './hooks/useAdvancedAnalytics'

const SSE_REFRESH_DEBOUNCE_MS = 250
const SECURITY_SSE_EVENTS = new Set([
  'sandbox_violation', 'sandbox_step_violation', 'sandbox_execution_revoked',
  'sandbox_bound', 'sandbox_created', 'conflicts_detected', 'conflict_resolved',
  'conflicts_auto_resolved', 'workflow_step_overridden',
])
const CONFLICT_SSE_EVENTS = new Set([
  'conflicts_detected', 'conflict_resolved', 'conflicts_auto_resolved',
])

/**
 * 仪表盘数据组合根：按领域拆分的面板 hook 在此组装，跨面板联动（SSE 实时刷新、
 * 编排 → 安全事件刷新）也在此接线。对外返回键与拆分前完全一致（有契约测试钉住）。
 */
export function useDashboardData() {
  const navigate = useNavigate()
  const { tp, tc, pageTitle } = usePageTranslation('dashboard')

  const statsPanel = useDashboardStats(tc)
  const { loadDashboardStats } = statsPanel
  const collabMetricsPanel = useCollabMetricsPanel()
  const monitorPanel = useAgentMonitorPanel()
  const trendPanel = useUnifiedTrendPanel()
  const graphPanel = useCollabGraphPanel()
  const securityPanel = useSecurityPanel({ setCollabTimeline: graphPanel.setCollabTimeline })
  const orchestrationPanel = useOrchestrationPanel({
    loadSecurityEvents: securityPanel.loadSecurityEvents,
    securityFilter: securityPanel.securityFilter,
  })
  const analytics = useAdvancedAnalytics()

  // 加载仪表盘数据（页面标题由 Dashboard 外壳统一维护，本 hook 可能被懒挂载）
  useEffect(() => {
    loadDashboardStats()
  }, [])

  const { loadSecurityEvents } = securityPanel
  const { loadCollabGraph, graphWindow } = graphPanel
  const { loadUnifiedTrend, trendWindow, trendSeverity, trendEventType } = trendPanel

  // SSE 回调只读取 ref，避免筛选态变化重建回调/定时器；刷新时使用最新 loader 与筛选参数。
  const latestRef = useRef({
    loadSecurityEvents,
    loadCollabGraph,
    loadUnifiedTrend,
    graphWindow,
    trendWindow,
    trendSeverity,
    trendEventType,
  })
  latestRef.current = {
    loadSecurityEvents,
    loadCollabGraph,
    loadUnifiedTrend,
    graphWindow,
    trendWindow,
    trendSeverity,
    trendEventType,
  }

  const securityRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const graphRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingConflictRefresh = useRef(false)

  // 安全事件/冲突类 SSE 合并为一次静默刷新（250ms 去抖），复用统一 loader 的序号保护。
  const scheduleSecurityRefresh = useCallback((isConflict: boolean) => {
    if (isConflict) pendingConflictRefresh.current = true
    if (securityRefreshTimer.current) clearTimeout(securityRefreshTimer.current)
    securityRefreshTimer.current = setTimeout(() => {
      securityRefreshTimer.current = null
      const latest = latestRef.current
      const shouldRefreshTrend = pendingConflictRefresh.current
      pendingConflictRefresh.current = false
      void latest.loadSecurityEvents(undefined, { silent: true })
      if (shouldRefreshTrend) {
        void latest.loadUnifiedTrend(
          latest.trendWindow,
          latest.trendSeverity,
          latest.trendEventType,
        )
      }
    }, SSE_REFRESH_DEBOUNCE_MS)
  }, [])

  // Agent 直接消息可能成批到达，协作图刷新同样去抖并使用最新时间窗。
  const scheduleGraphRefresh = useCallback(() => {
    if (graphRefreshTimer.current) clearTimeout(graphRefreshTimer.current)
    graphRefreshTimer.current = setTimeout(() => {
      graphRefreshTimer.current = null
      const latest = latestRef.current
      void latest.loadCollabGraph(latest.graphWindow)
    }, SSE_REFRESH_DEBOUNCE_MS)
  }, [])

  useEffect(() => () => {
    if (securityRefreshTimer.current) {
      clearTimeout(securityRefreshTimer.current)
      securityRefreshTimer.current = null
    }
    if (graphRefreshTimer.current) {
      clearTimeout(graphRefreshTimer.current)
      graphRefreshTimer.current = null
    }
    pendingConflictRefresh.current = false
  }, [])

  useCollaborationSSE({
    enabled: true,
    onEvent: useCallback((event: { event_type?: string }) => {
      const et = event.event_type || ''
      if (et === 'agent.direct_message') {
        scheduleGraphRefresh()
        return
      }
      if (!SECURITY_SSE_EVENTS.has(et)) return
      scheduleSecurityRefresh(CONFLICT_SSE_EVENTS.has(et))
    }, [scheduleGraphRefresh, scheduleSecurityRefresh]),
  })

  // 获取任务状态文本
  const getStatusText = (status: string) => {
    const statusKey = `taskStatus.${status}`
    try {
      return tp(statusKey)
    } catch {
      return status
    }
  }

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) {
      return tp('labels.noRecentAgentActivity')
    }
    return new Date(dateStr).toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return {
    ...statsPanel,
    ...collabMetricsPanel,
    ...monitorPanel,
    ...securityPanel,
    ...trendPanel,
    ...graphPanel,
    ...orchestrationPanel,
    ...analytics,
    navigate,
    tp,
    tc,
    pageTitle,
    formatDate,
    formatDateTime,
    getStatusColor,
    getStatusText,
  }
}
