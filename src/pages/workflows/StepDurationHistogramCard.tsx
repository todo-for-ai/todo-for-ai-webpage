/**
 * 步骤耗时分布卡片
 *
 * 展示各步骤在 0-10s / 10-30s / 30-60s / 60-120s / 120-300s / 300s+ 区间的耗时分布。
 */
import { Card, Tooltip, Typography } from 'antd'
import type { StepDurationHistogramResult } from '../../api/agents'

const { Text } = Typography

const BUCKET_COLORS: Record<string, string> = {
  '0-10s': '#52c41a',
  '10-30s': '#a0d911',
  '30-60s': '#faad14',
  '60-120s': '#fa8c16',
  '120-300s': '#fa541c',
  '300s+': '#ff4d4f',
}

interface StepDurationHistogramCardProps {
  stepDurationHistogram: StepDurationHistogramResult | null
}

const StepDurationHistogramCard: React.FC<StepDurationHistogramCardProps> = ({ stepDurationHistogram }) => {
  if (!stepDurationHistogram || !stepDurationHistogram.steps || stepDurationHistogram.steps.length === 0) return null

  const bucketLabels = stepDurationHistogram.steps[0]?.buckets.map((b) => b.range) || []

  return (
    <Card title="步骤耗时分布" size="small" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {stepDurationHistogram.steps.slice(0, 8).map((step) => {
          const maxCount = Math.max(1, ...step.buckets.map((b) => b.count))
          return (
            <div key={step.step_key}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                <Tooltip title={`${step.step_key} 共 ${step.total} 次`}>
                  <span style={{ width: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#595959' }} title={step.step_key}>{step.step_key}</span>
                </Tooltip>
                <div style={{ flex: 1, display: 'flex', gap: 2, height: 14, alignItems: 'flex-end' }}>
                  {step.buckets.map((bucket) => {
                    const h = maxCount > 0 ? (bucket.count / maxCount) * 14 : 0
                    return (
                      <Tooltip key={bucket.range} title={`${bucket.range}: ${bucket.count}次`}>
                        <div style={{ flex: 1, height: Math.max(1, h), background: BUCKET_COLORS[bucket.range] || '#bfbfbf', borderRadius: 1, opacity: bucket.count > 0 ? 0.85 : 0.2 }} />
                      </Tooltip>
                    )
                  })}
                </div>
                <Text type="secondary" style={{ fontSize: 10, minWidth: 80, textAlign: 'right' }}>
                  总计 {step.total} 次
                </Text>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        {bucketLabels.map((label) => (
          <Text key={label} type="secondary" style={{ fontSize: 10 }}>
            <span style={{ display: 'inline-block', width: 10, height: 8, background: BUCKET_COLORS[label] || '#bfbfbf', borderRadius: 1, verticalAlign: 'middle' }} /> {label}
          </Text>
        ))}
      </div>
    </Card>
  )
}

export default StepDurationHistogramCard
