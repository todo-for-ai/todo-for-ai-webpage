/**
 * 创建 Agent 弹窗组件
 */

import { Form, Input, Modal } from 'antd'
import { ColumnTips } from '../../../components/common'

interface CreateAgentModalProps {
  visible: boolean
  loading: boolean
  tp: (key: string, options?: { defaultValue?: string }) => string
  onOk: () => void
  onCancel: () => void
  form: ReturnType<typeof Form.useForm>[0]
}

export const CreateAgentModal: React.FC<CreateAgentModalProps> = ({
  visible,
  loading,
  tp,
  onOk,
  onCancel,
  form,
}) => {
  return (
    <Modal
      title=<ColumnTips label={tp('createAgentModal.title')} term="agent" />
      open={visible}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={loading}
      okText={tp('createAgentModal.confirm')}
      cancelText={tp('createAgentModal.cancel')}
    >
      <Form layout="vertical" form={form}>
        <Form.Item
          name="name"
          label=<ColumnTips label={tp('createAgentModal.name')} term="agent" />
          rules={[{ required: true, message: tp('createAgentModal.nameRequired') }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="description" label={tp('createAgentModal.description')}>
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
