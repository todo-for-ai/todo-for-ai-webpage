import { useState } from 'react'
import { Button, Card, Input, Popconfirm, Space, Tag, Tooltip, Typography } from 'antd'
import {
  PauseCircleOutlined,
  PlayCircleOutlined,
  SendOutlined,
  StopOutlined,
  SwapLeftOutlined,
  SwapRightOutlined,
} from '@ant-design/icons'
import type { ClientSessionCommand } from '../../api/clientSessions'
import {
  COMMAND_KIND_LABEL,
  COMMAND_STATUS_META,
  formatTime,
} from './format'

const { Text, Title } = Typography
const { TextArea } = Input

interface Props {
  disabled: boolean
  exceeded: boolean
  actionLoading: string | null
  commands: ClientSessionCommand[]
  onSendMessage: (text: string) => Promise<boolean>
  onInterrupt: () => Promise<boolean>
  onStop: () => Promise<boolean>
  onResume: () => Promise<boolean>
  onTakeover: (interrupt?: boolean) => Promise<boolean>
  onHandback: () => Promise<boolean>
}

const SessionTakeover: React.FC<Props> = ({
  disabled,
  exceeded,
  actionLoading,
  commands,
  onSendMessage,
  onInterrupt,
  onStop,
  onResume,
  onTakeover,
  onHandback,
}) => {
  const [text, setText] = useState('')

  const submit = async () => {
    const trimmed = text.trim()
    if (!trimmed) return
    const ok = await onSendMessage(trimmed)
    if (ok) setText('')
  }

  const resumeDisabled = disabled || exceeded
  const resumeTip = disabled
    ? '会话已结束，无法恢复'
    : exceeded
      ? '预算已超限，请先追加预算或上调上限'
      : '需 runner 以 --keep-working 启动；恢复后按预算继续自动续跑'

  return (
    <Card
      variant="borderless"
      style={{ borderRadius: 8 }}
      title={<Title level={5} style={{ margin: 0 }}>接管控制</Title>}
      extra={
        <Space wrap>
          <Tooltip title="切换为人类接管：暂停自动续跑，人类消息优先处理">
            <Button
              icon={<SwapRightOutlined />}
              loading={actionLoading === 'takeover'}
              disabled={disabled}
              onClick={() => onTakeover(false)}
            >
              人工接管
            </Button>
          </Tooltip>
          <Popconfirm
            title="接管并中断当前轮次"
            description="立即暂停自动续跑并打断 Claude 当前轮次，保留上下文，确定？"
            okText="接管并中断"
            cancelText="取消"
            onConfirm={() => onTakeover(true)}
            disabled={disabled}
          >
            <Tooltip title="立即打断当前轮次并进入人类接管">
              <Button
                icon={<PauseCircleOutlined />}
                loading={actionLoading === 'takeover'}
                disabled={disabled}
              >
                接管并中断
              </Button>
            </Tooltip>
          </Popconfirm>
          <Tooltip title="交还自动模式：恢复 --keep-working 的自动续跑（需在预算内）">
            <Button
              icon={<SwapLeftOutlined />}
              loading={actionLoading === 'handback'}
              disabled={disabled}
              onClick={onHandback}
            >
              交还自动
            </Button>
          </Tooltip>
          <Tooltip title="打断当前轮次（Claude 会保留上下文，可继续发消息）">
            <Button
              icon={<PauseCircleOutlined />}
              loading={actionLoading === 'interrupt'}
              disabled={disabled}
              onClick={onInterrupt}
            >
              中断当前轮次
            </Button>
          </Tooltip>
          <Tooltip title={resumeTip}>
            <Button
              icon={<PlayCircleOutlined />}
              loading={actionLoading === 'resume'}
              disabled={resumeDisabled}
              onClick={onResume}
            >
              恢复续跑
            </Button>
          </Tooltip>
          <Popconfirm
            title="停止会话"
            description="将终止本机 Claude 进程并结束本次会话，确定停止？"
            okText="停止"
            cancelText="取消"
            onConfirm={onStop}
          >
            <Button
              danger
              icon={<StopOutlined />}
              loading={actionLoading === 'stop'}
              disabled={disabled}
            >
              停止会话
            </Button>
          </Popconfirm>
        </Space>
      }
    >
      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        <TextArea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
          placeholder={disabled ? '会话已结束，无法再发送消息' : '给本机 Claude 发指令或追加要求（Ctrl/Cmd + Enter 发送）'}
          disabled={disabled}
          maxLength={8000}
          showCount
        />
        <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {disabled
              ? '会话已结束。本地重新启动 runner 后可继续查看与接管。'
              : '消息会注入当前轮次；空闲时作为新一轮任务立即执行。'}
          </Text>
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={actionLoading === 'message'}
            disabled={disabled || !text.trim()}
            onClick={submit}
          >
            发送消息
          </Button>
        </Space>

        {commands.length > 0 ? (
          <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8 }}>
            <Text strong style={{ fontSize: 12 }}>最近指令</Text>
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {commands.slice(-8).reverse().map((c) => {
                const st = COMMAND_STATUS_META[c.status] || { label: c.status, color: 'default' }
                return (
                  <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                      {COMMAND_KIND_LABEL[c.kind] || c.kind}
                    </Tag>
                    <Tag color={st.color} style={{ marginInlineEnd: 0 }}>{st.label}</Tag>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      #{c.id} · {formatTime(c.created_at, true)}
                    </Text>
                    {c.result ? (
                      <Text type="secondary" ellipsis style={{ fontSize: 11, maxWidth: 280 }} title={c.result}>
                        {c.result}
                      </Text>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
      </Space>
    </Card>
  )
}

export default SessionTakeover
