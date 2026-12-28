import { useState, useEffect, useRef } from 'react'
import { Typography, Select, Button, Space, Drawer } from 'antd'
import { ReloadOutlined, PlusOutlined, SettingOutlined } from '@ant-design/icons'
import { useProjectStore } from '../stores'
import { KanbanBoard } from '../components/Kanban'
import type { KanbanBoardRef } from '../components/Kanban/KanbanBoard'
import { MarkdownEditor } from '../components/MarkdownEditor'
import type { Task } from '../api/tasks'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { FieldTips, PageIntro } from '../components/common'

const { Title, Paragraph } = Typography
const { Option } = Select

const Kanban = () => {
  const { tp, tc } = usePageTranslation('kanban')
  const [selectedProjectId, setSelectedProjectId] = useState<number | undefined>()
  const [viewingTask, setViewingTask] = useState<Task | null>(null)
  const [isDetailVisible, setIsDetailVisible] = useState(false)
  const kanbanRef = useRef<KanbanBoardRef>(null)

  const {
    projects,
    fetchProjects,
  } = useProjectStore()

  useEffect(() => {
    fetchProjects({
      page: 1,
      per_page: 100,
      status: 'active',
      sort_by: 'last_activity_at',
      sort_order: 'desc',
      include_stats: false
    })
  }, [fetchProjects])

  // 设置网页标题
  useEffect(() => {
    if (selectedProjectId && projects.length > 0) {
      const project = projects.find(p => p.id === selectedProjectId)
      const projectName = project?.name || tp('unknownProject')
      document.title = tp('pageTitleWithProject', { projectName })
    } else {
      document.title = tp('pageTitle')
    }

    // 组件卸载时恢复默认标题
    return () => {
      document.title = 'Todo for AI'
    }
  }, [selectedProjectId, projects, tp])

  const handleProjectChange = (projectId: number) => {
    setSelectedProjectId(projectId)
  }

  const handleTaskClick = (task: Task) => {
    setViewingTask(task)
    setIsDetailVisible(true)
  }

  const handleRefresh = () => {
    kanbanRef.current?.refresh()
  }

  const selectedProject = projects.find(p => p.id === selectedProjectId)

  return (
    <div className="page-container" style={{ padding: 0 }}>
      <PageIntro
        storageKey="page-intro:kanban:v1"
        title={tc('pageIntro.kanban.title')}
        description={tc('pageIntro.kanban.desc')}
      />
      {/* 页面头部 */}
      <div style={{ 
        padding: '24px 24px 16px 24px',
        borderBottom: '1px solid #f0f0f0',
        backgroundColor: '#fff'
      }}>
        <div className="flex-between">
          <div>
            <Title level={2} className="page-title" style={{ margin: 0 }}>
              {tp('title')}
            </Title>
            <Paragraph className="page-description" style={{ margin: '8px 0 0 0' }}>
              {tp('subtitle')}
            </Paragraph>
          </div>
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
            >
              {tp('actions.refresh')}
            </Button>
            <Button 
              type="primary" 
              icon={<PlusOutlined />}
              disabled={!selectedProjectId}
            >
              {tp('actions.createTask')}
            </Button>
          </Space>
        </div>

        {/* 项目选择器 */}
        <div style={{ marginTop: '16px' }}>
          <Space>
            <span style={{ fontWeight: 500 }}>
              <FieldTips label={tp('projectSelector.label')} tipId="kanban.projectSelector" template="{{term:kanban}} 先选择项目，看板只展示该项目下的任务；切换项目会重新加载列与卡片。" />
            </span>
            <Select
              placeholder={tp('projectSelector.placeholder')}
              style={{ width: 300 }}
              value={selectedProjectId}
              onChange={handleProjectChange}
              allowClear
            >
              {projects.map(project => (
                <Option key={project.id} value={project.id}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div 
                      style={{ 
                        width: '12px', 
                        height: '12px', 
                        borderRadius: '50%', 
                        backgroundColor: project.color,
                        flexShrink: 0
                      }} 
                    />
                    <span>{project.name}</span>
                  </div>
                </Option>
              ))}
            </Select>
            
            {selectedProject && (
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                padding: '4px 12px',
                backgroundColor: '#f6f8fa',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#666'
              }}>
                <span>{tp('projectSelector.currentProject')}</span>
                <div 
                  style={{ 
                    width: '8px', 
                    height: '8px', 
                    borderRadius: '50%', 
                    backgroundColor: selectedProject.color,
                  }} 
                />
                <span style={{ fontWeight: 500 }}>{selectedProject.name}</span>
              </div>
            )}
          </Space>
        </div>
      </div>

      {/* 看板内容 */}
      <div style={{ backgroundColor: '#f5f5f5', minHeight: 'calc(100vh - 200px)' }}>
        {selectedProjectId ? (
          <KanbanBoard
            ref={kanbanRef}
            projectId={selectedProjectId}
            onTaskClick={handleTaskClick}
          />
        ) : (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column',
            alignItems: 'center', 
            justifyContent: 'center',
            height: 400,
            color: '#999'
          }}>
            <SettingOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
            <div style={{ fontSize: '16px', marginBottom: '8px' }}>{tp('empty.title')}</div>
            <div style={{ fontSize: '14px' }}>{tp('empty.description')}</div>
          </div>
        )}
      </div>

      {/* 任务详情抽屉 */}
      <Drawer
        title={tp('drawer.title')}
        placement="right"
        width={800}
        open={isDetailVisible}
        onClose={() => setIsDetailVisible(false)}
      >
        {viewingTask && (
          <div>
            <div style={{ marginBottom: '24px' }}>
              <Title level={3}>{viewingTask.title}</Title>
              {viewingTask.description && (
                <Paragraph style={{ color: 'rgba(0, 0, 0, 0.65)' }}>
                  {viewingTask.description}
                </Paragraph>
              )}
            </div>

            <div>
              <Title level={4}>{tp('drawer.taskContent')}</Title>
              <MarkdownEditor
                value={viewingTask.content || ''}
                readOnly
                height={400}
                hideToolbar
                preview="preview"
              />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}

export default Kanban
