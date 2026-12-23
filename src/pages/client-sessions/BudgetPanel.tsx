import { useState } from 'react'
import { Alert, Button, Card, InputNumber, Select, Space, Tag, Typography } from 'antd'
import { PlusOutlined, SaveOutlined, ThunderboltOutlined } from '@ant-design/icons'
import type { BudgetUpdatePayload, ClientSessionBudget } from '../../api/clientSessions'
import { budgetLines, progressColor } from './format'

const { Text, Title } = Typography

interface Props {
  budget: ClientSessionBudget
  disabled?: boolean
  loading?: boolean
  onUpdate: (payload: BudgetUpdatePayload) => Promise<boolean>
}

const BudgetPanel: React.FC<Props> = ({ budget, disabled, loading, onUpdate }) => {
  const [addCost, setAddCost] = useState<number | null>(null)
  const [addTokens, setAddTokens] = useState<number | null>(null)
  const [addMinutes, setAddMinutes] = useState<number | null>(null)

  const toMinutes = (seconds: number | null) =>
    seconds == null ? null : Math.round((seconds / 60) * 100) / 100

  const [limitCost, setLimitCost] = useState<number | null>(budget.cost_budget_usd)
  const [limitTokens, setLimitTokens] = useState<number | null>(budget.token_budget)
  const [limitMinutes, setLimitMinutes] = useState<number | null>(
    toMinutes(budget.time_budget_seconds)
  )
  const [policy, setPolicy] = useState<'pause' | 'stop'>(
    budget.policy === 'stop' ? 'stop' : 'pause'
  )

  const lines = budgetLines(budget)
  const activeLines = lines.filter((l) => l.active)

  const submitAdd = async () => {
    const payload: BudgetUpdatePayload = {}
    if (addCost != null && addCost > 0) payload.add_cost_usd = addCost
    if (addTokens != null && addTokens > 0) payload.add_tokens = addTokens
    if (addMinutes != null && addMinutes > 0) payload.add_time_seconds = Math.round(addMinutes * 60)
    if (Object.keys(payload).length === 0) return
    const ok = await onUpdate(payload)
    if (ok) {
      setAddCost(null)
      setAddTokens(null)
      setAddMinutes(null)
    }
  }

  const submitLimits = async () => {
    const payload: BudgetUpdatePayload = {
      cost_budget_usd: limitCost,
      token_budget: limitTokens == null ? null : Math.round(limitTokens),
      time_budget_seconds: limitMinutes == null ? null : Math.round(limitMinutes * 60),
      budget_policy: policy,
    }
    await onUpdate(payload)
  }

  return (
    <Card
      variant="borderless"
      style={{ borderRadius: 8 }}
      title={
        <Space>
          <ThunderboltOutlined style={{ color: '#13c2c2' }} />
          <Title level={5} style={{ margin: 0 }}>预算与用量</Title>
          <Tag color={budget.policy === 'stop' ? 'red' : 'orange'}>
            超限策略：{budget.policy === 'stop' ? '停止会话' : '暂停等追加'}
          </Tag>
        </Space>
      }
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {budget.exceeded ? (
          <Alert
            type="warning"
            showIcon
            message="预算已超限"
            description={
              budget.policy === 'stop'
                ? '到达上限后会话会被停止；可追加预算或修改上限后重新启动。'
                : '会话已暂停自动续跑；追加预算或上调上限后会自动恢复。'
            }
          />
        ) : null}

        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          {lines.map((line) => (
            <div key={line.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text strong>{line.label}</Text>
                <Text type={line.exceeded ? 'danger' : 'secondary'}>
                  {line.usedText} / {line.limitText}
                  {line.active ? `（${line.percent.toFixed(0)}%）` : ''}
                </Text>
              </div>
              <div
                style={{
                  height: 8,
                  borderRadius: 4,
                  background: '#f0f0f0',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${line.active ? line.percent : 0}%`,
                    height: '100%',
                    borderRadius: 4,
                    background: progressColor(line),
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          ))}
          {activeLines.length === 0 ? (
            <Text type="secondary">当前会话未设置时间 / Token / 费用上限。</Text>
          ) : null}
        </Space>

        <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 10 }}>
          <Text strong style={{ display: 'block', marginBottom: 6 }}>追加预算</Text>
          <Space wrap size={[8, 8]}>
            <InputNumber
              min={0}
              step={0.1}
              precision={2}
              placeholder="追加费用 USD"
              value={addCost}
              onChange={(v) => setAddCost(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 130 }}
            />
            <InputNumber
              min={0}
              step={1000}
              placeholder="追加 Token"
              value={addTokens}
              onChange={(v) => setAddTokens(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 130 }}
            />
            <InputNumber
              min={0}
              step={5}
              placeholder="追加时间（分钟）"
              value={addMinutes}
              onChange={(v) => setAddMinutes(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 150 }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              loading={loading}
              disabled={disabled}
              onClick={submitAdd}
            >
              追加
            </Button>
          </Space>
        </div>

        <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 10 }}>
          <Text strong style={{ display: 'block', marginBottom: 6 }}>修改上限（留空表示不限制）</Text>
          <Space wrap size={[8, 8]}>
            <InputNumber
              min={0}
              step={0.1}
              precision={2}
              placeholder="费用上限 USD"
              value={limitCost}
              onChange={(v) => setLimitCost(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 130 }}
            />
            <InputNumber
              min={0}
              step={10000}
              placeholder="Token 上限"
              value={limitTokens}
              onChange={(v) => setLimitTokens(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 130 }}
            />
            <InputNumber
              min={0}
              step={10}
              placeholder="时间上限（分钟）"
              value={limitMinutes}
              onChange={(v) => setLimitMinutes(typeof v === 'number' ? v : null)}
              disabled={disabled}
              style={{ width: 150 }}
            />
            <Select
              value={policy}
              onChange={(v) => setPolicy(v)}
              disabled={disabled}
              style={{ width: 150 }}
              options={[
                { value: 'pause', label: '超限暂停' },
                { value: 'stop', label: '超限停止' },
              ]}
            />
            <Button
              icon={<SaveOutlined />}
              loading={loading}
              disabled={disabled}
              onClick={submitLimits}
            >
              保存上限
            </Button>
          </Space>
        </div>
      </Space>
    </Card>
  )
}

export default BudgetPanel
