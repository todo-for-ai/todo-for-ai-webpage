import { useEffect, useState } from 'react'
import { Form, Input, Modal, Select, Typography, message } from 'antd'
import type { PersonalAgentPeer } from '../../api/personalAgent'
import { tasksApi, type Task } from '../../api/tasks'

const { Text } = Typography

export type PeerActionMode = 'message' | 'delegate' | null

interface Props {
  mode: PeerActionMode
  peer: PersonalAgentPeer | null
  onClose: () => void
  onSendMessage: (toUserId: number, content: string, taskId?: number) => Promise<unknown>
  onCreateDelegation: (toUserId: number, taskId: number, note?: string) => Promise<unknown>
}

export default function PeerActionModal({
  mode,
  peer,
  onClose,
  onSendMessage,
  onCreateDelegation,
}: Props) {
  const [form] = Form.useForm()
  const [tasks, setTasks] = useState<Task[]>([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!mode) return
    form.resetFields()
    tasksApi
      .getTasks({ per_page: 100 })
      .then((res) => setTasks(res?.data || []))
      .catch(() => setTasks([]))
  }, [mode, peer, form])

  const peerName = peer?.display_name || peer?.agent?.name || (peer ? `Agent #${peer.agent_id}` : '')
  const isMessage = mode === 'message'

  const handleOk = async () => {
    if (!peer) return
    try {
      const values = await form.validateFields()
      setSubmitting(true)
      if (isMessage) {
        await onSendMessage(
          peer.user_id,
          String(values.content || '').trim(),
          values.task_id ? Number(values.task_id) : undefined,
        )
      } else {
        await onCreateDelegation(
          peer.user_id,
          Number(values.task_id),
          String(values.note || '').trim() || undefined,
        )
      }
      onClose()
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const taskOptions = tasks.map((task) => ({
    value: task.id,
    label: `#${task.id} ${task.title}`,
  }))

  return (
    <Modal
      open={mode !== null}
      title={isMessage ? `给 ${peerName} 发消息` : `把任务委托给 ${peerName}`}
      okText={isMessage ? '发送' : '发出委托'}
      cancelText="取消"
      confirmLoading={submitting}
      onOk={() => void handleOk()}
      onCancel={onClose}
      destroyOnClose
    >
      <Text type="secondary">
        {isMessage
          ? '消息会进入对方的 Personal Agent 通知，双方需在同一工作区。'
          : '委托需要对方确认；接受后才会创建任务分配，并按其项目权限执行。'}
      </Text>
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        {isMessage ? (
          <>
            <Form.Item
              name="content"
              label="消息内容"
              rules={[{ required: true, message: '请填写消息内容' }]}
            >
              <Input.TextArea rows={4} maxLength={4000} showCount placeholder="需要对方协助什么？" />
            </Form.Item>
            <Form.Item name="task_id" label="关联任务（可选）">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="选择一条你可见的任务"
                options={taskOptions}
              />
            </Form.Item>
          </>
        ) : (
          <>
            <Form.Item
              name="task_id"
              label="要委托的任务"
              rules={[{ required: true, message: '请选择任务' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="选择一条你拥有或参与的项目任务"
                options={taskOptions}
              />
            </Form.Item>
            <Form.Item name="note" label="说明（可选）">
              <Input.TextArea rows={3} maxLength={2000} showCount placeholder="为什么委托、期望产出是什么" />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  )
}
