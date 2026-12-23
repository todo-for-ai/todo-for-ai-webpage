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
import { DeleteOutlined, PlusOutlined, SearchOutlined, BulbOutlined } from '@ant-design/icons'
import type { PersonalAgentMemory } from '../../api/personalAgent'

const { Text } = Typography

interface Props {
  memories: PersonalAgentMemory[]
  onAdd: (data: { title: string; content: string; kind?: string }) => Promise<unknown>
  onForget: (memoryId: number) => Promise<unknown>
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

export default function MemoryCard({ memories, onAdd, onForget, onSearch }: Props) {
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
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
        <Form.Item name="kind" initialValue="preference" style={{ width: 120 }}>
          <Select options={KIND_OPTIONS.map(({ value, label }) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="content" rules={[{ required: true, message: '请填写内容' }]} style={{ flex: 2, minWidth: 240 }}>
          <Input placeholder="记忆内容，如：先给结论，再给风险，最后给下一步" maxLength={4000} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={saving}>
            记住
          </Button>
        </Form.Item>
      </Form>

      <List
        size="small"
        dataSource={memories}
        locale={{ emptyText: '还没有个人记忆' }}
        renderItem={(memory) => (
          <List.Item
            actions={[
              <Popconfirm
                key="forget"
                title="忘记这条记忆？"
                description="忘记后不会再参与召回。"
                okText="忘记"
                cancelText="取消"
                onConfirm={() => void onForget(memory.id)}
              >
                <Button type="text" danger size="small" icon={<DeleteOutlined />} />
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
        )}
      />
    </Card>
  )
}
