import { useState } from 'react'
import {
  Button,
  Card,
  Form,
  Input,
  List,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  BulbOutlined,
} from '@ant-design/icons'
import type { PersonalAgentMemory } from '../../api/personalAgent'
import { FieldTips } from '../../components/common'

const { Text } = Typography

export interface MemoryEditInput {
  title?: string
  content?: string
  kind?: string
}

interface Props {
  memories: PersonalAgentMemory[]
  onAdd: (data: { title: string; content: string; kind?: string }) => Promise<unknown>
  onForget: (memoryId: number) => Promise<unknown>
  onEdit: (memoryId: number, data: MemoryEditInput) => Promise<unknown>
  onSearch: (query: string) => Promise<unknown>
}

const KIND_OPTIONS = [
  { value: 'preference', label: '偏好', color: 'blue' },
  { value: 'fact', label: '事实', color: 'green' },
  { value: 'workflow', label: '工作方式', color: 'orange' },
  { value: 'note', label: '备注', color: 'default' },
]

function kindTag(kind?: string) {
  const option = KIND_OPTIONS.find((item) => item.value === kind)
  return (
    <Tag color={option?.color || 'default'} style={{ borderRadius: 4 }}>
      {option?.label || kind || '备注'}
    </Tag>
  )
}

export default function MemoryCard({ memories, onAdd, onForget, onEdit, onSearch }: Props) {
  const [form] = Form.useForm()
  const [editForm] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [query, setQuery] = useState('')

  const handleAdd = async (values: { title: string; content: string; kind?: string }) => {
    setSaving(true)
    try {
      await onAdd(values)
      form.resetFields()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存记忆失败')
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (memory: PersonalAgentMemory) => {
    setEditingId(memory.id)
    editForm.setFieldsValue({
      title: memory.title || '',
      content: memory.content || '',
      kind: memory.kind || 'note',
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    editForm.resetFields()
  }

  /** 只把真正改动的字段提交给 PATCH，避免无意义的写库。 */
  const handleEditSave = async (memory: PersonalAgentMemory, values: MemoryEditInput) => {
    const payload: MemoryEditInput = {}
    const nextTitle = values.title?.trim()
    const nextContent = values.content?.trim()
    if (nextTitle !== undefined && nextTitle !== (memory.title || '')) payload.title = nextTitle
    if (nextContent !== undefined && nextContent !== (memory.content || '')) payload.content = nextContent
    if (values.kind && values.kind !== memory.kind) payload.kind = values.kind
    if (!payload.title && !payload.content && !payload.kind) {
      message.info('没有改动')
      cancelEdit()
      return
    }
    setSaving(true)
    try {
      await onEdit(memory.id, payload)
      setEditingId(null)
      editForm.resetFields()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '修改记忆失败')
    } finally {
      setSaving(false)
    }
  }

  const renderRow = (memory: PersonalAgentMemory) => {
    if (editingId === memory.id) {
      return (
        <List.Item key={memory.id}>
          <Form
            form={editForm}
            layout="vertical"
            onFinish={(values) => void handleEditSave(memory, values)}
            style={{ width: '100%' }}
          >
            <Space size={8} style={{ width: '100%', marginBottom: 8 }} align="start">
              <Form.Item
                name="title"
                rules={[{ required: true, whitespace: true, message: '标题不能为空' }]}
                style={{ flex: 1, marginBottom: 0 }}
              >
                <Input placeholder="标题" maxLength={200} />
              </Form.Item>
              <Form.Item name="kind" style={{ width: 120, marginBottom: 0 }}>
                <Select options={KIND_OPTIONS.map(({ value, label }) => ({ value, label }))} />
              </Form.Item>
            </Space>
            <Form.Item
              name="content"
              rules={[{ required: true, whitespace: true, message: '内容不能为空' }]}
              style={{ marginBottom: 8 }}
            >
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={4000} />
            </Form.Item>
            <Space size={8}>
              <Button type="primary" size="small" htmlType="submit" loading={saving}>
                保存
              </Button>
              <Button size="small" onClick={cancelEdit} disabled={saving}>
                取消
              </Button>
              <Text type="secondary" style={{ fontSize: 12 }}>
                保存后这条记忆标记为「手工」
              </Text>
            </Space>
          </Form>
        </List.Item>
      )
    }
    return (
      <List.Item
        key={memory.id}
        actions={[
          <Button
            key="edit"
            type="text"
            size="small"
            icon={<EditOutlined />}
            aria-label={`编辑记忆 ${memory.title || memory.id}`}
            onClick={() => startEdit(memory)}
          />,
          <Popconfirm
            key="forget"
            title="忘记这条记忆？"
            description="忘记后不会再参与召回。"
            okText="忘记"
            cancelText="取消"
            onConfirm={() => void onForget(memory.id)}
          >
            <Button
              type="text"
              danger
              size="small"
              icon={<DeleteOutlined />}
              aria-label={`忘记记忆 ${memory.title || memory.id}`}
            />
          </Popconfirm>,
        ]}
      >
        <List.Item.Meta
          title={
            <Space size={6}>
              {kindTag(memory.kind)}
              <Text strong>{memory.title || `记忆 #${memory.id}`}</Text>
              {memory.human_edited ? <Tag color="cyan" style={{ borderRadius: 4 }}>手工</Tag> : null}
            </Space>
          }
          description={
            <Text type="secondary" ellipsis={{ tooltip: memory.content }}>
              {memory.content}
            </Text>
          }
        />
      </List.Item>
    )
  }

  return (
    <Card
      title={
        <Space>
          <BulbOutlined style={{ color: '#fa8c16' }} />
          <span>个人记忆</span>
          <Tag style={{ borderRadius: 4 }}>{memories.length}</Tag>
        </Space>
      }
      style={{ borderRadius: 8 }}
      extra={
        <Input
          allowClear
          size="small"
          prefix={<SearchOutlined />}
          placeholder="检索标题 / 内容"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onPressEnter={() => void onSearch(query)}
          style={{ width: 200 }}
        />
      }
    >
      <Form form={form} layout="inline" onFinish={handleAdd} style={{ marginBottom: 16, rowGap: 8 }}>
        <Form.Item name="title" rules={[{ required: true, message: '请填写标题' }]} style={{ flex: 1, minWidth: 160 }}>
          <Input placeholder="偏好标题，如：周报格式" maxLength={200} />
        </Form.Item>
        <Form.Item
          name="kind"
          initialValue="preference"
          label={<FieldTips label="类型" tipId="personalAgent.memoryKind" template="{{term:memoryEntry}} 类型区分偏好、事实、待办，便于召回时按场景筛。" />}
          style={{ width: 120 }}
        >
          <Select options={KIND_OPTIONS.map(({ value, label }) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="content" rules={[{ required: true, message: '请填写内容' }]} style={{ flex: 2, minWidth: 240 }}>
          <Input placeholder="记忆内容，如：先给结论，再给风险，最后给下一步" maxLength={4000} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={saving && editingId === null}>
            记住
          </Button>
        </Form.Item>
      </Form>

      <List
        size="small"
        dataSource={memories}
        locale={{ emptyText: '还没有个人记忆' }}
        renderItem={renderRow}
      />
    </Card>
  )
}
