import { useEffect, useRef } from 'react'
import { Card, Empty, Space, Tag, Typography } from 'antd'
import { FieldTimeOutlined } from '@ant-design/icons'
import type { ClientSessionEvent } from '../../api/clientSessions'
import { eventKindMeta, formatTime, summarizeToolInput } from './format'

const { Text, Title } = Typography

interface Props {
  events: ClientSessionEvent[]
  loading?: boolean
}

const KIND_BG: Record<string, string> = {
  assistant: '#f0f7ff',
  tool_use: '#f0fafa',
  result: '#f6ffed',
  error: '#fff2f0',
  user_message: '#e6f4ff',
  prompt: '#e6f4ff',
  auto_continue: '#f0fafa',
  command: '#fff7e6',
}

const Timeline: React.FC<Props> = ({ events, loading }) => {
  const boxRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = boxRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [events.length])

  return (
    <Card
      variant="borderless"
      style={{ borderRadius: 8 }}
      loading={loading && events.length === 0}
      title={
        <Space>
          <FieldTimeOutlined style={{ color: '#1677ff' }} />
          <Title level={5} style={{ margin: 0 }}>事件时间线</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>{events.length} 条</Text>
        </Space>
      }
    >
      {events.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无事件，等待本地会话上报" />
      ) : (
        <div
          ref={boxRef}
          style={{ maxHeight: 520, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          {events.map((e) => {
            const meta = eventKindMeta(e.kind)
            const toolSummary = summarizeToolInput(e.tool_input)
            return (
              <div
                key={e.id}
                style={{
                  border: '1px solid #f0f0f0',
                  borderLeft: `3px solid ${
                    e.kind === 'error' ? '#ff4d4f'
                      : e.kind === 'result' ? '#52c41a'
                        : e.kind === 'tool_use' ? '#13c2c2'
                          : '#1677ff'
                  }`,
                  borderRadius: 6,
                  padding: '8px 10px',
                  background: KIND_BG[e.kind] || '#fafafa',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>{meta.label}</Tag>
                  {e.tool_name ? <Tag style={{ marginInlineEnd: 0 }}>{e.tool_name}</Tag> : null}
                  <Text type="secondary" style={{ fontSize: 11, marginLeft: 'auto' }}>
                    #{e.id} · {formatTime(e.created_at, true)}
                  </Text>
                </div>
                {e.message ? (
                  <div
                    style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      fontSize: 13,
                      lineHeight: 1.55,
                      color: e.kind === 'error' ? '#cf1322' : undefined,
                    }}
                  >
                    {e.message}
                  </div>
                ) : null}
                {toolSummary ? (
                  <div
                    style={{
                      marginTop: 6,
                      padding: '4px 8px',
                      background: 'rgba(0,0,0,0.03)',
                      borderRadius: 4,
                      fontSize: 11,
                      fontFamily: 'monospace',
                      wordBreak: 'break-all',
                      color: '#595959',
                    }}
                  >
                    {toolSummary}
                  </div>
                ) : null}
                {e.usage ? (
                  <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 4 }}>
                    {Object.entries(e.usage)
                      .filter(([, v]) => v != null && typeof v !== 'object')
                      .slice(0, 8)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(' · ')}
                  </Text>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

export default Timeline
