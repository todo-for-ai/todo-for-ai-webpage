/**
 * 步骤耗时分布直方图卡片
 *
 * 展示各步骤的详细耗时分布 SVG 直方图。
 */
import { Card, Space, Typography } from 'antd'
import { BarChartOutlined } from '@ant-design/icons'
import type { StepDurationHistogramResult } from '../../api/agents'

const { Text } = Typography

interface StepDurationHistCardProps {
  stepDurationHist: StepDurationHistogramResult | null
}

const StepDurationHistCard: React.FC<StepDurationHistCardProps> = ({ stepDurationHist }) => {
  if (!stepDurationHist || !stepDurationHist.steps || stepDurationHist.steps.length === 0) return null

  const totalSamples = stepDurationHist.steps.reduce((sum, step) => sum + step.total, 0)

  return (
    <Card
      title={<Space><BarChartOutlined /> 步骤耗时分布直方图</Space>}
      style={{ marginBottom: 24 }}
      extra={<Text type="secondary" style={{ fontSize: 12 }}>样本数: {totalSamples}</Text>}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {stepDurationHist.steps.slice(0, 5).map((step) => {
          const buckets = step.buckets
          const maxCount = Math.max(1, ...buckets.map((b) => b.count))
          const barW = 32
          const barGap = 4
          const svgH = 60
          return (
            <div key={step.step_key} style={{ background: '#fafafa', borderRadius: 4, padding: '6px 8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text strong style={{ fontSize: 12 }}>{step.step_key}</Text>
                <Text type="secondary" style={{ fontSize: 10 }}>样本: {step.total}</Text>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <svg width={buckets.length * (barW + barGap)} height={svgH} style={{ display: 'block' }}>
                  {buckets.map((bucket, bi) => {
                    const h = maxCount > 0 ? (bucket.count / maxCount) * (svgH - 16) : 0
                    return (
                      <g key={bucket.range}>
                        <rect x={bi * (barW + barGap)} y={svgH - 12 - h} width={barW} height={Math.max(h, 1)} fill="#1890ff" rx={2} />
                        <text x={bi * (barW + barGap) + barW / 2} y={svgH - 2} fontSize={7} fill="#8c8c8c" textAnchor="middle">{bucket.range}</text>
                        {bucket.count > 0 && (
                          <text x={bi * (barW + barGap) + barW / 2} y={svgH - 14 - h} fontSize={7} fill="#595959" textAnchor="middle">{bucket.count}</text>
                        )}
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export default StepDurationHistCard
