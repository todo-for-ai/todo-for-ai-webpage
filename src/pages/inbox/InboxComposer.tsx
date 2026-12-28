import { Alert, Button, Input } from 'antd'
import { SendOutlined } from '@ant-design/icons'
import type { ActivePeer } from './types'
import { Tips } from '../../components/common'

interface InboxComposerProps {
  activePeer: ActivePeer | null
  content: string
  taskIdInput: string
  sending: boolean
  onChangeContent: (value: string) => void
  onChangeTaskId: (value: string) => void
  onSend: () => void
}

export function InboxComposer({
  activePeer,
  content,
  taskIdInput,
  sending,
  onChangeContent,
  onChangeTaskId,
  onSend,
}: InboxComposerProps) {
  return (
    <div className="inbox-composer">
      {!activePeer && (
        <Alert
          type="warning"
          showIcon
          message="未确定收件人，请从会话列表选择或新建会话后再发送"
          style={{ marginBottom: 8 }}
        />
      )}
      <Input.TextArea
        value={content}
        onChange={(e) => onChangeContent(e.target.value)}
        placeholder={activePeer ? `发送给 ${activePeer.display_name}…` : '输入消息…'}
        autoSize={{ minRows: 2, maxRows: 6 }}
        maxLength={10000}
        showCount
        disabled={sending || !activePeer}
        data-testid="inbox-input"
        onPressEnter={(e) => {
          if (!e.shiftKey) {
            e.preventDefault()
            onSend()
          }
        }}
      />
      <div className="inbox-composer-actions">
        <Tips
          tipId="inbox.taskIdInput"
          template="{{term:task}} 填上任务 ID 后，这条消息会挂到该任务的会话线，对方（人/Agent）在任务详情里也能看到上下文。"
        >
          <Input
            value={taskIdInput}
            onChange={(e) => onChangeTaskId(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            placeholder="关联任务 ID（可选）"
            style={{ width: 180 }}
            disabled={sending || !activePeer}
            data-testid="inbox-task-input"
          />
        </Tips>
        <Button
          type="primary"
          icon={<SendOutlined />}
          loading={sending}
          disabled={!content.trim() || !activePeer}
          onClick={onSend}
          data-testid="inbox-send"
        >
          发送
        </Button>
      </div>
    </div>
  )
}
