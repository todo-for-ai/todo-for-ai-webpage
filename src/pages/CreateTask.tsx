import React, { useEffect, useCallback, useState } from 'react'
import { Form, Input, InputNumber, DatePicker, Select, Button, Space, Card, Row, Col, Checkbox, Breadcrumb, message, Typography, Upload } from 'antd'
import { SaveOutlined, ArrowLeftOutlined, HomeOutlined, PlusOutlined } from '@ant-design/icons'
import type { UploadFile } from 'antd'
import { useNavigate } from 'react-router-dom'
import MilkdownEditor from '../components/MilkdownEditor'
import ResizableContainer from '../components/ResizableContainer'
import { TaskEditStatus } from '../components/TaskEditStatus'
import { useCreateTask } from '../hooks/useCreateTask'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { taskLabelsApi } from '../api/taskLabels'
import { projectsApi } from '../api/projects'
import { projectContextApi } from '../api/projectContext'
import { PageIntro } from '../components/common/PageIntro'
import { FieldTips, HintIcon } from '../components/common'

const { Title, Paragraph } = Typography
const { Option } = Select

const CreateTask: React.FC = () => {
  const { tp, tc } = usePageTranslation('createTask')
  const navigate = useNavigate()
  const hook = useCreateTask(tp)
  const [labelOptions, setLabelOptions] = useState<{ label: string; value: string }[]>([])
  const [memberOptions, setMemberOptions] = useState<{ label: string; value: string }[]>([])
  const [attachmentFiles, setAttachmentFiles] = useState<UploadFile[]>([])
  const attachmentRawFiles = attachmentFiles
    .map((item) => item.originFileObj)
    .filter(Boolean) as File[]

  const {
    form,
    loading,
    isEditMode,
    editorContent,
    setEditorContent,
    taskLoaded,
    originalTaskContent,
    isAutoSaving,
    lastSavedTime,
    defaultProjectId,
    handleSubmit,
    handleSubmitAndEdit,
    handleCancel,
    debouncedSaveDraft,
    debouncedSaveEditDraft,
    debouncedAutoSave,
    performAutoSave,
  } = hook
  const selectedProjectId = Form.useWatch('project_id', form)

  useEffect(() => {
    const pageTitle = isEditMode ? tp('title.edit') : tp('title.create')
    document.title = `${pageTitle} - Todo for AI`
    return () => { document.title = 'Todo for AI' }
  }, [isEditMode, tp])

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Ctrl+S (Windows) or Cmd+S (Mac) - 保存并编辑
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
      event.preventDefault()
      handleSubmitAndEdit(attachmentRawFiles)
    }
    // Ctrl+Enter (Windows) or Cmd+Enter (Mac) - 提交表单
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      handleSubmit(attachmentRawFiles)
    }
  }, [handleSubmitAndEdit, handleSubmit, attachmentRawFiles])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  useEffect(() => {
    const loadTaskLabels = async () => {
      if (!selectedProjectId) {
        setLabelOptions([])
        return
      }
      try {
        const data = await taskLabelsApi.getTaskLabels({ project_id: Number(selectedProjectId) })
        const options = (data.items || []).map((item) => ({
          label: item.name,
          value: item.name
        }))
        setLabelOptions(options)
      } catch (error) {
        console.error('Failed to load task labels:', error)
      }
    }

    loadTaskLabels()
  }, [selectedProjectId])

  useEffect(() => {
    const loadAssignableMembers = async () => {
      if (!selectedProjectId) {
        setMemberOptions([])
        return
      }
      try {
        const projectId = Number(selectedProjectId)
        const [, memberData, overview] = await Promise.all([
          projectsApi.getProject(projectId),
          projectsApi.getProjectMembers(projectId),
          projectContextApi.getProjectOverview(projectId),
        ])

        // 项目成员（含 owner，仅 active）+ 项目可见 Agent（工作区 Agent 或成员名下授权 Agent）
        const humans = (memberData.items || [])
          .filter((item) => item.status === 'active' && item.user_id != null)
          .map((item) => ({
            label: `${item.user?.full_name || item.user?.nickname || item.user?.username || `#${item.user_id}`} (Human)`,
            value: `human:${item.user_id}`
          }))

        const agents = (overview.agents || [])
          .filter((agent) => agent.status === 'active')
          .map((agent) => ({
            label: `${agent.display_name || agent.name || `Agent #${agent.id}`} (Agent)`,
            value: `agent:${agent.id}`
          }))

        setMemberOptions([...humans, ...agents])
      } catch (error) {
        console.error('Failed to load assignable members:', error)
        setMemberOptions([])
      }
    }
    loadAssignableMembers()
  }, [selectedProjectId])

  return (
    <div style={{ padding: '24px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      <PageIntro
        storageKey="page-intro:createTask:v1"
        title={tc('pageIntro.createTask.title')}
        description={tc('pageIntro.createTask.desc')}
      />
      <Breadcrumb style={{ marginBottom: '24px' }}>
        <Breadcrumb.Item>
          <HomeOutlined />
          <span onClick={() => navigate('/todo-for-ai/pages')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            {tp('navigation.home')}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span onClick={() => {
            const projectId = form.getFieldValue('project_id') || defaultProjectId
            if (projectId) {
              navigate(`/todo-for-ai/pages/projects/${projectId}?tab=tasks`)
            } else {
              navigate('/todo-for-ai/pages/projects')
            }
          }} style={{ cursor: 'pointer' }}>
            {tp('navigation.projectTaskList')}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>{isEditMode ? tp('title.edit') : tp('title.create')}</Breadcrumb.Item>
      </Breadcrumb>

      <Card className="flat-card" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Button type="text" className="flat-btn flat-btn--secondary" icon={<ArrowLeftOutlined />} onClick={handleCancel}>
            {tp('navigation.returnToProjectTaskList')}
          </Button>
          <div style={{ flex: 1 }}>
            <Title level={2} style={{ margin: 0 }}>
              <PlusOutlined style={{ marginRight: '12px' }} />
              {isEditMode ? tp('title.edit') : tp('title.create')}
            </Title>
            <Paragraph type="secondary" style={{ margin: '4px 0 0 0' }}>
              {isEditMode ? tp('description.edit') : tp('description.create')}
            </Paragraph>
          </div>
        </div>
      </Card>

      <TaskEditStatus
        currentContent={editorContent}
        originalContent={originalTaskContent}
        lastSavedTime={lastSavedTime}
        onSave={handleSubmit}
        onAutoSave={performAutoSave}
        isSaving={loading || isAutoSaving}
        enabled={isEditMode}
      />

      <Card>
        <Form form={form} layout="vertical" onFinish={() => handleSubmit(attachmentRawFiles)}>
          <ResizableContainer defaultWidth={1000} minWidth={600} maxWidth={4000} defaultFullWidth storageKey="taskEditor_contentWidth">
            <Card className="flat-card" size="small" style={{ marginBottom: '16px' }}>
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item label={tp('form.project.label')} name="project_id" rules={[{ required: true, message: tp('form.project.required') }]}>
                    <Select placeholder={tp('form.project.placeholder')} showSearch allowClear={false} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label={tp('form.title.label')} name="title" tooltip={tp('form.title.tooltip')}>
                    <Input placeholder={tp('form.title.placeholder')} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="is_ai_task" valuePropName="checked" style={{ marginTop: '30px' }}>
                    <Checkbox>
                      {tp('form.assignToAI')}
                      <HintIcon term="aiTask" />
                    </Checkbox>
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            <Card className="flat-card" title={<div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--mario-green, #349439)' }}>📝 {tp('form.content.title')}</div>} style={{ marginBottom: '16px' }}>
              <Form.Item name="content" rules={[{ required: true, message: tp('form.content.required') }]}>
                {(!isEditMode || taskLoaded) ? (
                  <MilkdownEditor
                    value={editorContent}
                    onChange={(value) => {
                      const newValue = value || ''
                      const normalizedNewValue = newValue.replace(/\r\n/g, '\n').trim()
                      const normalizedCurrentValue = (editorContent || '').replace(/\r\n/g, '\n').trim()
                      if (normalizedNewValue !== normalizedCurrentValue) {
                        React.startTransition(() => {
                          setEditorContent(newValue)
                          form.setFieldValue('content', newValue)
                        })
                        if (!isEditMode) debouncedSaveDraft(newValue)
                        else { debouncedSaveEditDraft(newValue); debouncedAutoSave() }
                      }
                    }}
                    onSave={() => handleSubmitAndEdit(attachmentRawFiles)}
                    autoHeight={true}
                    minHeight={300}
                    hideToolbar={false}
                  />
                ) : <div style={{ minHeight: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{tp('form.content.loading')}</div>}
              </Form.Item>
            </Card>

            <Card className="flat-card" title={tp('form.settings.title')} size="small" style={{ marginBottom: '24px' }}>
              <Row gutter={16}>
                <Col span={6}>
                  <Form.Item
                    label={<FieldTips label={tp('form.settings.status.label')} tipId="task.status" template="{{term:taskStatus}}" />}
                    name="status"
                  >
                    <Select>
                      <Option value="todo">{tp('form.settings.status.todo')}</Option>
                      <Option value="in_progress">{tp('form.settings.status.inProgress')}</Option>
                      <Option value="review">{tp('form.settings.status.review')}</Option>
                      <Option value="done">{tp('form.settings.status.done')}</Option>
                      <Option value="cancelled">{tp('form.settings.status.cancelled')}</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label={<FieldTips label={tp('form.settings.priority.label')} tipId="task.priority" template="{{term:taskPriority}}" />}
                    name="priority"
                  >
                    <Select>
                      <Option value="low">{tp('form.settings.priority.low')}</Option>
                      <Option value="medium">{tp('form.settings.priority.medium')}</Option>
                      <Option value="high">{tp('form.settings.priority.high')}</Option>
                      <Option value="urgent">{tp('form.settings.priority.urgent')}</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label={<FieldTips label={tp('form.settings.dueDate.label')} tipId="task.dueDate" template="{{term:taskDueDate}}" />}
                    name="due_date"
                  >
                    <DatePicker style={{ width: '100%' }} placeholder={tp('form.settings.dueDate.placeholder')} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label={<FieldTips label={tp('form.settings.tags.label')} tipId="task.tags" template="{{term:label}} 输入即新建标签，回车确认；可用于过滤与分组。" />}
                    name="tags"
                  >
                    <Select
                      mode="tags"
                      placeholder={tp('form.settings.tags.placeholder')}
                      style={{ width: '100%' }}
                      options={labelOptions}
                    />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="放置要求（可选）"
                    name="node_required_labels"
                    tooltip="跨机器路由：指定任务必须由带这些标签的执行节点承接（如 gpu / builders）。留空表示任意节点"
                  >
                    <Select
                      mode="tags"
                      placeholder="如 gpu、builders"
                      style={{ width: '100%' }}
                      options={[
                        { value: 'gpu', label: 'gpu' },
                        { value: 'builders', label: 'builders' },
                        { value: 'windows', label: 'windows' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="节点地域（可选）"
                    name="node_region"
                    tooltip="跨机器路由：只把任务派给该地域的执行节点（如 cn-east）。留空表示不限"
                  >
                    <Input placeholder="如 cn-east" allowClear />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item label="Agent 能力要求" name="required_capabilities" tooltip="指定需要哪些能力的 Agent 来处理此任务，系统会优先分配匹配的 Agent">
                    <Select
                      mode="multiple"
                      placeholder="选择所需能力"
                      style={{ width: '100%' }}
                      options={[
                        { value: 'code_review', label: '代码审查' },
                        { value: 'testing', label: '测试' },
                        { value: 'deployment', label: '部署' },
                        { value: 'documentation', label: '文档' },
                        { value: 'research', label: '研究' },
                        { value: 'coordination', label: '协调' },
                        { value: 'frontend', label: '前端' },
                        { value: 'backend', label: '后端' },
                        { value: 'devops', label: '运维' },
                        { value: 'security', label: '安全' },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={6}>
                  <Form.Item
                    label="Token 预算上限（可选）"
                    name="token_budget"
                    tooltip="执行面强制上限（口径 input+output，不含缓存）：到上限即被拦截"
                  >
                    <InputNumber<number>
                      min={0}
                      placeholder="如 50000"
                      style={{ width: '100%' }}
                      formatter={(v) => (v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '')}
                      parser={(v) => Number((v || '').replace(/,/g, ''))}
                    />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="时长预算上限（分钟）"
                    name="time_budget_minutes"
                    tooltip="硬超时：到上限即中止（report 策略下也生效）。留空表示不限"
                  >
                    <InputNumber min={0} placeholder="如 30" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="成本上限（美元）"
                    name="budget_cost_usd"
                    tooltip="引擎上报真实成本时生效（Claude Code 的 total_cost_usd）"
                  >
                    <InputNumber<number> min={0} step={0.1} placeholder="如 3" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="回合上限"
                    name="budget_turns"
                    tooltip="Claude Code 的 --max-turns 硬上限；其它引擎不支持则该维度不生效"
                  >
                    <InputNumber min={0} placeholder="如 20" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={6}>
                  <Form.Item
                    label="Token 预算下限（可选）"
                    name="budget_tokens_min"
                    tooltip="软下限：低于该值且仍有实质工作可做时，执行者会被要求继续推进（防糊弄）"
                  >
                    <InputNumber<number>
                      min={0}
                      placeholder="如 20000"
                      style={{ width: '100%' }}
                      formatter={(v) => (v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '')}
                      parser={(v) => Number((v || '').replace(/,/g, ''))}
                    />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="时长预算下限（分钟）"
                    name="budget_minutes_min"
                    tooltip="软下限：用于研究型/长跑任务，避免过早收工"
                  >
                    <InputNumber min={0} placeholder="如 10" style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="超预算时"
                    name="budget_on_overrun"
                    tooltip="report=继续完成并说明；stop=到上限即停；ask=写审批事件，由人决定是否追加额度"
                  >
                    <Select
                      style={{ width: '100%' }}
                      options={[
                        { value: 'report', label: '继续完成并说明' },
                        { value: 'stop', label: '到上限即停' },
                        { value: 'ask', label: '暂停并走审批' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    label="预算备注（可选）"
                    name="budget_note"
                    tooltip="会随预算一起下发给 Agent，例如「先做核心链路」"
                  >
                    <Input placeholder="如 先做核心链路" allowClear maxLength={200} />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label={tp('form.settings.assignees.label')} name="assignees">
                    <Select
                      mode="multiple"
                      placeholder={tp('form.settings.assignees.placeholder')}
                      style={{ width: '100%' }}
                      options={memberOptions}
                      allowClear
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label={tp('form.settings.mentions.label')} name="mentions">
                    <Select
                      mode="multiple"
                      placeholder={tp('form.settings.mentions.placeholder')}
                      style={{ width: '100%' }}
                      options={memberOptions}
                      allowClear
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Card>

            <Card className="flat-card" title={tp('form.attachments.title')} size="small" style={{ marginBottom: '24px' }}>
              <Upload.Dragger
                multiple
                beforeUpload={(file) => {
                  const MAX_SIZE = 20 * 1024 * 1024
                  const ALLOWED_EXT = ['.txt', '.md', '.json', '.csv', '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.zip', '.tar', '.gz', '.py', '.js', '.ts', '.tsx', '.jsx', '.java', '.go', '.rs', '.sql', '.yaml', '.yml']
                  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase()
                  if (!ALLOWED_EXT.includes(ext)) {
                    message.error(`${file.name}: 不支持此文件类型`)
                    return Upload.LIST_IGNORE
                  }
                  if (file.size > MAX_SIZE) {
                    message.error(`${file.name}: 文件超过 20MB 限制`)
                    return Upload.LIST_IGNORE
                  }
                  setAttachmentFiles((prev) => [...prev, file])
                  return false
                }}
                onRemove={(file) => {
                  setAttachmentFiles((prev) => prev.filter((item) => item.uid !== file.uid))
                }}
                fileList={attachmentFiles}
              >
                <p>{tp('form.attachments.hint')}</p>
                <p>{tp('form.attachments.subHint')}</p>
              </Upload.Dragger>
            </Card>
          </ResizableContainer>

          <div style={{ textAlign: 'center', marginTop: '32px' }}>
            <Space size="large">
              <Button type="text" className="flat-btn flat-btn--secondary" size="large" icon={<ArrowLeftOutlined />} onClick={handleCancel}>
                {tp('actions.common.return')}
              </Button>
              <Button type="primary" className="flat-btn-solid flat-btn-solid--primary" size="large" icon={<SaveOutlined />} loading={loading} htmlType="submit">
                {isEditMode ? tp('actions.common.update') : tp('actions.createMode.create')}
              </Button>
            </Space>
          </div>
        </Form>
      </Card>
    </div>
  )
}

export default CreateTask
