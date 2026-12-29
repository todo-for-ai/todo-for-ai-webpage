/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react'
import { Breadcrumb, Button, Space, Tag } from 'antd'
import { HomeOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { PageHeader } from '../../../components/common'

interface TaskDetailHeaderProps {
  task: any
  projects: any[]
  navigate: any
  onEdit: () => void
  onDelete: () => void
  onRefresh: () => void
  tp: (key: string, opts?: any) => string
  intro?: { storageKey: string; title: React.ReactNode; description: React.ReactNode }
}

/**
 * 任务详情页头：面包屑 → 标题（任务名）→ 状态标签 + 操作区。
 * 统一走 PageHeader，与其他页面保持同一视觉层级（T4 收敛）。
 */
export const TaskDetailHeader: React.FC<TaskDetailHeaderProps> = ({
  task,
  projects,
  navigate,
  onEdit,
  onDelete,
  onRefresh,
  tp,
  intro
}) => {
  const project = projects.find(p => p.id === task?.project_id)

  return (
    <PageHeader
      title={task?.title || tp('taskInfo.loading')}
      summary={project?.name || undefined}
      intro={intro}
      above={(
        <Breadcrumb>
          <Breadcrumb.Item>
            <HomeOutlined />
            <span onClick={() => navigate('/todo-for-ai/pages')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
              {tp('navigation.home')}
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>
            <span
              onClick={() => navigate(`/todo-for-ai/pages/projects/${task?.project_id}?tab=tasks`)}
              style={{ cursor: 'pointer' }}
            >
              {project?.name || tp('taskInfo.unknownProject')}
            </span>
          </Breadcrumb.Item>
          <Breadcrumb.Item>{task?.title || tp('taskInfo.loading')}</Breadcrumb.Item>
        </Breadcrumb>
      )}
      actions={(
        <Space wrap>
          {task?.status && (
            <Tag color={
              task.status === 'done' ? 'green'
                : task.status === 'in_progress' ? 'blue'
                  : task.status === 'blocked' ? 'red'
                    : task.status === 'review' ? 'cyan'
                      : 'default'
            }>
              {tp(`status.${task.status}`)}
            </Tag>
          )}
          <Button icon={<ReloadOutlined />} onClick={onRefresh}>
            {tp('actions.refresh')}
          </Button>
          <Button type="primary" icon={<EditOutlined />} onClick={onEdit}>
            {tp('actions.edit')}
          </Button>
          <Button danger icon={<DeleteOutlined />} onClick={onDelete}>
            {tp('actions.delete')}
          </Button>
        </Space>
      )}
    />
  )
}
