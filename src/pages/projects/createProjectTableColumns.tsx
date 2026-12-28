import { Button, Popconfirm, Space, Tag } from 'antd'
import {
  CheckSquareOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Project } from '../../api/projects'
import { ColumnTips, KeyTips } from '../../components/common'
import { LinkButton } from '../../components/SmartLink'
import type { ProjectActionHandlers, ProjectTranslate } from './types'

interface CreateProjectTableColumnsOptions extends ProjectActionHandlers {
  t: ProjectTranslate
  locale: string
}

export const createProjectTableColumns = ({
  t,
  locale,
  onEdit,
  onDelete,
  onArchive,
}: CreateProjectTableColumnsOptions): ColumnsType<Project> => {
  return [
    {
      // 列头说明走 ColumnTips：锚点 tipId 固定为 project.name，浏览器门禁按它核对
      title: <ColumnTips label={t('table.columns.name')} tipId="project.name" template="{{term:project}}" />,
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      render: (text: string, record: Project) => (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: record.color,
                flexShrink: 0,
              }}
            />
            <LinkButton
              to={`/todo-for-ai/pages/projects/${record.id}`}
              type="link"
              style={{ padding: 0, fontWeight: 500, height: 'auto' }}
            >
              {text}
            </LinkButton>
            <KeyTips tipId="project.id" content="项目的唯一编号（出现在链接与 API 里）。同一工作区内不会重复，可用来精确定位项目。">
              #{record.id}
            </KeyTips>
          </div>
          {record.description && (
            <div style={{ color: '#999', fontSize: '12px', marginTop: '4px' }}>
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: <ColumnTips label={t('table.columns.status')} tipId="project.status" template="{{term:projectStatus}}" />,
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const statusConfig = {
          active: { color: 'green', text: t('status.active') },
          archived: { color: 'orange', text: t('status.archived') },
          deleted: { color: 'red', text: t('status.deleted') },
        }
        const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.active
        return <Tag color={config.color}>{config.text}</Tag>
      },
    },
    {
      title: <ColumnTips label={t('table.columns.stats')} tipId="project.stats" content="项目的任务数统计：总数 / 已完成 / 待处理。待处理 = 未完成且未取消的任务。" />,
      key: 'stats',
      width: 140,
      render: (_: unknown, record: Project) => {
        if (record.total_tasks && record.total_tasks > 0) {
          return (
            <div style={{ fontSize: '12px' }}>
              <div>
                {t('stats.total')}: {record.total_tasks}
              </div>
              <div style={{ color: '#52c41a' }}>
                {t('stats.completed')}: {record.completed_tasks}
              </div>
              <div style={{ color: '#fa8c16', fontWeight: 500 }}>
                {t('stats.pending')}: {record.pending_tasks}
              </div>
            </div>
          )
        }
        return '-'
      },
    },
    {
      title: <ColumnTips label={t('table.columns.lastActivity')} tipId="project.lastActivity" content="该项目最近一次有任务变动的日期与时间。排序默认按它「新→旧」，便于快速看到最近有动静的项目。" />,
      dataIndex: 'last_activity_at',
      key: 'last_activity_at',
      width: 160,
      sorter: true,
      render: (date: string) => {
        if (!date) return '-'
        const dateObj = new Date(date)
        return (
          <div style={{ fontSize: '12px' }}>
            <div>{dateObj.toLocaleDateString(locale)}</div>
            <div style={{ color: '#999' }}>
              {dateObj.toLocaleTimeString(locale, { hour12: false })}
            </div>
          </div>
        )
      },
    },
    {
      title: <ColumnTips label={t('table.columns.createdAt')} tipId="project.createdAt" content="项目创建的时间，之后不会变动；排序时用于按创建先后查看。" />,
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      sorter: true,
      render: (date: string) => {
        const dateObj = new Date(date)
        return (
          <div style={{ fontSize: '12px' }}>
            <div>{dateObj.toLocaleDateString(locale)}</div>
            <div style={{ color: '#999' }}>
              {dateObj.toLocaleTimeString(locale, { hour12: false })}
            </div>
          </div>
        )
      },
    },
    {
      title: <ColumnTips label={t('table.columns.actions')} tipId="project.actions" content="查看详情、进入任务列表、编辑、归档或删除。归档保留历史但不再新增工作；删除不可恢复。" />,
      key: 'action',
      width: 220,
      fixed: 'right',
      render: (_: unknown, record: Project) => (
        <Space size="small">
          <LinkButton
            to={`/todo-for-ai/pages/projects/${record.id}`}
            type="text"
            icon={<EyeOutlined />}
            size="small"
          >
            {t('buttons.view')}
          </LinkButton>
          <LinkButton
            to={`/todo-for-ai/pages/projects/${record.id}?tab=tasks`}
            type="text"
            icon={<CheckSquareOutlined />}
            size="small"
          >
            {t('buttons.tasks')}
          </LinkButton>
          <Button type="text" icon={<EditOutlined />} size="small" onClick={() => onEdit(record)}>
            {t('buttons.edit')}
          </Button>
          {record.status === 'active' && (
            <Popconfirm
              title={t('confirm.archive')}
              onConfirm={() => onArchive(record)}
              okText={t('confirm.ok')}
              cancelText={t('confirm.cancel')}
            >
              <Button type="text" size="small">
                {t('buttons.archive')}
              </Button>
            </Popconfirm>
          )}
          <Popconfirm
            title={t('confirm.delete')}
            description={t('confirm.deleteDescription')}
            onConfirm={() => onDelete(record)}
            okText={t('confirm.ok')}
            cancelText={t('confirm.cancel')}
          >
            <Button type="text" icon={<DeleteOutlined />} size="small" danger>
              {t('buttons.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]
}
