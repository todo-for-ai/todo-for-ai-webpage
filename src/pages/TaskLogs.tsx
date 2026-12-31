/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Card, Input, List, Space, Tag, Typography, message } from 'antd'
import { ArrowLeftOutlined, PlusOutlined } from '@ant-design/icons'
import { tasksApi, type TaskLog } from '../api/tasks'
import { getErrorMessage } from '../utils/errorUtils'
import { Tips } from '../components/common'

const { TextArea } = Input
const { Title, Text, Paragraph } = Typography

const TaskLogs = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [items, setItems] = useState<TaskLog[]>([])
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')

  const taskId = Number(id)

  const loadLogs = async () => {
    if (!taskId) return
    try {
      setLoading(true)
      const data = await tasksApi.getTaskLogs(taskId, { page: 1, per_page: 200 })
      setItems(data.items || [])
    } catch (error: any) {
      message.error(getErrorMessage(error, 'Failed to load task logs'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [taskId]) // eslint-disable-line react-hooks/exhaustive-deps -- loadLogs is stable within this scope

  const appendLog = async () => {
    if (!taskId || !content.trim()) {
      return
    }
    try {
      setLoading(true)
      await tasksApi.appendTaskLog(taskId, content.trim())
      setContent('')
      await loadLogs()
      message.success('Task log appended')
    } catch (error: any) {
      message.error(getErrorMessage(error, 'Failed to append task log'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ padding: '24px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      <Card className="flat-card" style={{ marginBottom: 16 }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Button type="text" className="flat-btn flat-btn--secondary" icon={<ArrowLeftOutlined />} onClick={() => navigate(`/todo-for-ai/pages/tasks/${taskId}`)}>
              Back to task
            </Button>
            <Title level={4} style={{ margin: 0 }}><Tips label="任务日志" term="task" /> #{taskId}</Title>
          </Space>
        </Space>
      </Card>

      <Card className="flat-card" title="Append Log" style={{ marginBottom: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <TextArea
            rows={4}
            value={content}
            placeholder="Append a log line for this task"
            onChange={(event) => setContent(event.target.value)}
          />
          <Button type="text" className="flat-btn flat-btn--primary" icon={<PlusOutlined />} onClick={appendLog} loading={loading}>
            Append
          </Button>
        </Space>
      </Card>

      <Card className="flat-card" title="Log Stream">
        <List
          loading={loading}
          dataSource={items}
          locale={{ emptyText: 'No logs yet' }}
          renderItem={(item) => (
            <List.Item>
              <div style={{ width: '100%' }}>
                <Space style={{ marginBottom: 8 }}>
                  <Tag>{item.actor_type}</Tag>
                  <Text type="secondary">{new Date(item.created_at).toLocaleString()}</Text>
                </Space>
                <Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{item.content}</Paragraph>
              </div>
            </List.Item>
          )}
        />
      </Card>
    </div>
  )
}

export default TaskLogs
