import { useCallback, useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Empty,
  Modal,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
} from 'antd'
import { RobotOutlined, UserOutlined, EyeOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { taskReviewApi, type ReviewTask } from '../api/taskReview.js'
import { getErrorMessage } from '../utils/errorUtils.js'
import TaskReviewPanel from './TaskReviewPanel.js'
import { Tips } from './common/Tips'

interface ReviewQueueProps {
  workspaceId: number
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diffMs = now - then
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHour = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHour / 24)

  if (diffSec < 60) return `${diffSec} 秒前`
  if (diffMin < 60) return `${diffMin} 分钟前`
  if (diffHour < 24) return `${diffHour} 小时前`
  return `${diffDay} 天前`
}

const ReviewQueue: React.FC<ReviewQueueProps> = ({ workspaceId }) => {
  const [items, setItems] = useState<ReviewTask[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  const [reviewTarget, setReviewTarget] = useState<ReviewTask | null>(null)

  const loadPending = useCallback(async () => {
    try {
      setLoading(true)
      const data = await taskReviewApi.listPending(workspaceId, page)
      setItems(data.items || [])
      setTotal(data.total)
    } catch (error) {
      message.error(getErrorMessage(error, '加载待审查任务失败'))
    } finally {
      setLoading(false)
    }
  }, [workspaceId, page])

  useEffect(() => {
    loadPending()
  }, [loadPending])

  const handleReviewed = useCallback(() => {
    setReviewTarget(null)
    loadPending()
  }, [loadPending])

  const columns: ColumnsType<ReviewTask> = [
    {
      title: <Tips label="任务名称" template="提交审查的任务标题，点击右侧「审查」可查看完整产出并给出结论。" />,
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record) => (
        <Typography.Text ellipsis title={title}>
          {title || `#${record.id}`}
        </Typography.Text>
      ),
    },
    {
      title: <Tips label="创建者" template="任务由 AI Agent 还是人工创建；AI 创建的任务通常需要人工复核产出。" />,
      dataIndex: 'creator_type',
      key: 'creator',
      width: 120,
      render: (creatorType: string) => {
        const isAI = creatorType === 'ai'
        return (
          <Tag
            icon={isAI ? <RobotOutlined /> : <UserOutlined />}
            color={isAI ? 'blue' : 'green'}
          >
            {isAI ? 'AI' : 'Human'}
          </Tag>
        )
      },
    },
    {
      title: <Tips label="提交时间" template="任务最近一次更新并进入待审查队列的时间。" />,
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 140,
      render: (val: string) => formatRelativeTime(val),
    },
    {
      title: <Tips label="操作" template="打开审查面板，查看 Agent 产出并选择通过或驳回。" />,
      key: 'actions',
      width: 100,
      render: (_: unknown, record: ReviewTask) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setReviewTarget(record)}
        >
          审查
        </Button>
      ),
    },
  ]

  return (
    <Card
      title={
        <Space>
          <span>待审查任务</span>
          <Tips template="所有已完成、等待人工确认的任务产出。审查通过后可继续流转，驳回则需说明原因。" />
          <Badge count={total} overflowCount={99} size="small" />
        </Space>
      }
    >
      {loading && items.length === 0 ? (
        <Spin style={{ display: 'block', margin: '20px auto' }} />
      ) : items.length === 0 ? (
        <Empty description="暂无待审查任务" />
      ) : (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            showSizeChanger: false,
          }}
          onChange={(paginationInfo) => {
            setPage(paginationInfo.current || 1)
          }}
          size="small"
        />
      )}

      <Modal
        title={`审查任务${reviewTarget ? `: ${reviewTarget.title || `#${reviewTarget.id}`}` : ''}`}
        open={!!reviewTarget}
        onCancel={() => setReviewTarget(null)}
        footer={null}
        width={640}
        destroyOnClose
      >
        {reviewTarget && (
          <TaskReviewPanel
            taskId={reviewTarget.id}
            feedbackContent={reviewTarget.feedback_content}
            creatorType={reviewTarget.creator_type}
            creatorIdentifier={reviewTarget.creator_identifier}
            onReviewed={handleReviewed}
          />
        )}
      </Modal>
    </Card>
  )
}

export default ReviewQueue
