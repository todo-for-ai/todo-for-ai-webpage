import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, Select, Space, Switch, Tag, Tooltip, Typography, message } from 'antd'
import { BellOutlined, ReloadOutlined } from '@ant-design/icons'
import {
  personalAgentApi,
  type PersonalAgentPushHistory,
  type PersonalAgentPushHistoryItem,
} from '../../api/personalAgent'
import { INTERVAL_OPTIONS } from './pushIntervals'

const { Text } = Typography

/** 主行动色：#1677ff 上白字 4.10:1 不达 AA，压深到 #0f62d6（白字 5.62:1）。 */
const ACCENT = '#0f62d6'


function relativeTime(value?: string | null): string {
  if (!value) return ''
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return ''
  const diff = Date.now() - ts
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return new Date(value).toLocaleDateString()
}

export interface PushStatusBarProps {
  /** 打开某条推送所在的会话（点历史条目跳过去）。 */
  onOpenConversation?: (conversationId: number) => void
  /** 保存后通知父组件（聊天页可顺带刷新会话列表）。 */
  onSaved?: (push: PersonalAgentPushHistory['push']) => void
  /** 值变化即重拉状态（父组件刚置读过会话时用来同步未读计数）。 */
  refreshSignal?: number
}

/**
 * 主动推送状态条：一眼看到「开没开、多久推一次、上次什么时候推的」，
 * 并能就地改设置、回看最近几条推送与已读状态。
 *
 * 设置写入走 PUT /agents/personal 的 ``settings.push``；后端会整体替换
 * ``settings`` 对象，所以这里**合并旧 settings**（保留 theme 等其它键），
 * 避免「改推送把别人的设置抹掉」。
 */
export default function PushStatusBar({ onOpenConversation, onSaved, refreshSignal }: PushStatusBarProps) {
  const [data, setData] = useState<PersonalAgentPushHistory | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  // 表单草稿：保存前不覆盖父数据；保存成功后再从响应回读
  const [enabledDraft, setEnabledDraft] = useState(true)
  const [intervalDraft, setIntervalDraft] = useState<number>(30)

  const applyData = useCallback((next: PersonalAgentPushHistory | null) => {
    setData(next)
    if (next?.push) {
      setEnabledDraft(Boolean(next.push.enabled))
      setIntervalDraft(Number(next.push.interval_minutes) || 30)
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      applyData(await personalAgentApi.getPushHistory(20))
    } catch {
      // 推送状态读不到不该阻塞聊天；状态条显示「—」即可
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [applyData])

  useEffect(() => {
    void load()
    // refreshSignal 变化（父组件刚置读过会话）= 未读计数可能变了，重拉一次；
    // 首次挂载也走这里，不再单独加一个只会跑一次的 effect。
  }, [load, refreshSignal])

  const items: PersonalAgentPushHistoryItem[] = useMemo(
    () => (data?.items || []).slice(0, 3),
    [data],
  )

  const unread = data?.unread ?? 0

  const save = useCallback(async () => {
    if (saving) return
    setSaving(true)
    try {
      // 先读当前 profile 的完整 settings，再只覆盖 push 块
      const profile = await personalAgentApi.getMyAgent()
      const settings = { ...(profile.settings || {}) } as Record<string, unknown>
      settings.push = {
        enabled: enabledDraft,
        interval_minutes: intervalDraft,
      }
      const updated = await personalAgentApi.updateMyAgent({ settings })
      message.success('推送设置已保存')
      const next = await personalAgentApi.getPushHistory(20)
      applyData(next)
      onSaved?.(next.push)
      // 后端回读可能把设置归一化（如 30.0 → 30），以响应为准
      if (updated?.push) {
        setEnabledDraft(Boolean(updated.push.enabled))
        setIntervalDraft(Number(updated.push.interval_minutes) || 30)
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存推送设置失败')
    } finally {
      setSaving(false)
    }
  }, [applyData, enabledDraft, intervalDraft, onSaved, saving])

  const push = data?.push
  const running = Boolean(push?.scheduler_running)
  const effective = Boolean(push?.effective)
  const statusColor = effective ? 'green' : push?.enabled === false ? 'default' : 'orange'
  const statusText = effective
    ? '开启'
    : push?.enabled === false
      ? '关闭'
      : '已设置但调度未运行'

  return (
    <Card
      size="small"
      style={{ borderRadius: 8 }}
      styles={{ body: { padding: '10px 14px' } }}
      loading={loading && !data}
      title={
        <Space size={8}>
          <BellOutlined style={{ color: ACCENT }} />
          <span>主动推送</span>
          <Tag color={statusColor} style={{ borderRadius: 4 }}>
            {statusText}
          </Tag>
          {unread > 0 ? (
            <Tag color="orange" style={{ borderRadius: 4 }}>
              {unread} 条未读
            </Tag>
          ) : null}
        </Space>
      }
      extra={
        <Tooltip title="刷新推送状态与历史">
          <Button type="text" size="small" icon={<ReloadOutlined />} onClick={() => void load()} />
        </Tooltip>
      }
    >
      <Space wrap size={[16, 8]} align="center">
        <Space size={6}>
          <Text type="secondary" style={{ fontSize: 12 }}>开关</Text>
          <Switch
            size="small"
            checked={enabledDraft}
            onChange={setEnabledDraft}
            aria-label="主动推送开关"
          />
        </Space>
        <Space size={6}>
          <Text type="secondary" style={{ fontSize: 12 }}>频率</Text>
          <Select
            size="small"
            style={{ width: 120 }}
            value={intervalDraft}
            disabled={!enabledDraft}
            options={INTERVAL_OPTIONS.map((minutes) => ({
              value: minutes,
              label: `每 ${minutes} 分钟`,
            }))}
            onChange={(value: number) => setIntervalDraft(value)}
            aria-label="推送频率"
          />
        </Space>
        <Text type="secondary" style={{ fontSize: 12 }}>
          上次推送：{push?.last_push_at ? relativeTime(push.last_push_at) : '还没有'}
        </Text>
        <Button
          type="primary"
          size="small"
          loading={saving}
          onClick={() => void save()}
          style={{ background: ACCENT, borderColor: ACCENT }}
        >
          保存
        </Button>
        {!running && push?.enabled !== false ? (
          <Text type="warning" style={{ fontSize: 12 }}>
            后台调度未启动（多 worker 部署时属正常，点击「让助手整理收件箱」可手动补推）
          </Text>
        ) : null}
      </Space>

      {items.length ? (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {items.map((item) => (
            <Space key={item.id} size={8} style={{ fontSize: 12 }}>
              <Tag
                color={item.kind === 'reminder' ? 'orange' : 'blue'}
                style={{ borderRadius: 4, marginInlineEnd: 0 }}
              >
                {item.kind === 'reminder' ? '提醒' : '摘要'}
              </Tag>
              <Text
                type={item.read ? 'secondary' : undefined}
                ellipsis
                style={{ maxWidth: 320, fontSize: 12 }}
              >
                {item.summary || '（无摘要）'}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {relativeTime(item.created_at)}
              </Text>
              {!item.read ? (
                <Tag color="orange" style={{ borderRadius: 4 }}>未读</Tag>
              ) : null}
              {item.conversation_id && onOpenConversation ? (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto', fontSize: 12 }}
                  onClick={() => onOpenConversation(item.conversation_id as number)}
                >
                  查看
                </Button>
              ) : null}
            </Space>
          ))}
        </div>
      ) : data ? (
        <Text type="secondary" style={{ fontSize: 12, marginTop: 8, display: 'block' }}>
          还没有主动推送。开启后助手会按收件箱要点与到点提醒来找你。
        </Text>
      ) : null}
    </Card>
  )
}
