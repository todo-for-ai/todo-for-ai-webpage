import { useCallback, useEffect, useRef, useState } from 'react'
import { agentsApi } from '../../../api/agents'

/** 协作指标面板：按天数窗口拉取 Agent 协作指标。从 useDashboardData 原样拆出。 */
export function useCollabMetricsPanel() {
  const [collabMetrics, setCollabMetrics] = useState<any>(null)
  const [collabLoading, setCollabLoading] = useState(false)
  const [collabDays, setCollabDays] = useState(7)
  const requestSeq = useRef(0)

  const loadCollabMetrics = useCallback(async () => {
    const seq = ++requestSeq.current
    setCollabLoading(true)
    try {
      const result = await agentsApi.getCollaborationMetrics({ days: collabDays })
      if (seq !== requestSeq.current) return
      setCollabMetrics(result)
    } catch {
      // silent
    } finally {
      if (seq === requestSeq.current) setCollabLoading(false)
    }
  }, [collabDays])

  useEffect(() => {
    loadCollabMetrics()
  }, [loadCollabMetrics])

  return {
    collabMetrics,
    setCollabMetrics,
    collabLoading,
    setCollabLoading,
    collabDays,
    setCollabDays,
    loadCollabMetrics,
  }
}
