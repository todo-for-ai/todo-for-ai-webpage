/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Card,
  Form,
  Input,
  message,
  Button,
  Space,
  Select,
  Switch,
  Row,
  Col,
  Divider,
} from 'antd'
import { SaveOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useProjectStore } from '../stores'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { organizationsApi, type Organization } from '../api/organizations'
import {
  projectsApi,
  type CreateProjectData,
  type ProjectUrlEnvironment,
} from '../api/projects'
import { getErrorMessage } from '../utils/errorUtils'
import { FieldTips, TermText } from '../components/common'

const TECH_STACK_OPTIONS = [
  'Python', 'Flask', 'FastAPI', 'Django',
  'Node.js', 'TypeScript', 'React', 'Vue',
  'Go', 'Rust', 'Java', 'Spring Boot',
  'PostgreSQL', 'MySQL', 'Redis', 'MongoDB',
  'Docker', 'Kubernetes',
].map((value) => ({ label: value, value }))

const URL_ENVIRONMENTS: ProjectUrlEnvironment[] = [
  'local', 'dev', 'test', 'pre', 'prod', 'other',
]

const buildFormUrls = (project: any): any[] => {
  if (Array.isArray(project.urls) && project.urls.length > 0) {
    return project.urls.map((item: any, index: number) => ({
      environment: item.environment || 'other',
      label: item.label || '',
      url: item.url || '',
      description: item.description || '',
      is_primary: !!item.is_primary,
      sort_order: item.sort_order ?? index,
    }))
  }

  // 兼容只有旧字段的历史项目
  const legacyUrls: any[] = []
  if (project.local_url) {
    legacyUrls.push({
      environment: 'local',
      label: '',
      url: project.local_url,
      description: '',
      is_primary: true,
      sort_order: 0,
    })
  }
  if (project.production_url) {
    legacyUrls.push({
      environment: 'prod',
      label: '',
      url: project.production_url,
      description: '',
      is_primary: true,
      sort_order: legacyUrls.length,
    })
  }
  return legacyUrls
}

const CreateProject: React.FC = () => {
  const { tp } = usePageTranslation('createProject')
  const tpRef = useRef(tp)
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [form] = Form.useForm()
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(false)
  const { createProject, updateProject } = useProjectStore()

  const environmentOptions = URL_ENVIRONMENTS.map((value) => ({
    value,
    label: tp(`form.urls.environmentOptions.${value}`),
  }))

  useEffect(() => {
    tpRef.current = tp
  }, [tp])

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const orgData = await organizationsApi.getOrganizations({ page: 1, per_page: 200 })
        setOrganizations(orgData.items || [])
      } catch (error) {
        console.warn('Failed to load organizations:', error)
      }

      if (!id) {
        return
      }
      try {
        setLoading(true)
        const project = await projectsApi.getProject(parseInt(id, 10))
        form.setFieldsValue({
          name: project.name,
          description: project.description,
          color: project.color,
          github_url: project.github_url,
          project_context: project.project_context,
          organization_id: project.organization_id ?? undefined,
          tech_stack: project.tech_stack || [],
          tags: project.tags || [],
          default_branch: project.default_branch || 'main',
          claude_md: project.claude_md || '',
          feishu_group_linked: !!project.feishu_group_linked,
          feishu_chat_id: project.feishu_chat_id || '',
          feishu_group_name: project.feishu_group_name || '',
          urls: buildFormUrls(project),
        })
      } catch (error) {
        message.error(getErrorMessage(error, tpRef.current('messages.loadFailed')))
      } finally {
        setLoading(false)
      }
    }

    loadInitialData()
  }, [id, form])

  const handleSubmit = async (values: any) => {
    try {
      const projectData: CreateProjectData = {
        name: values.name,
        description: values.description,
        color: values.color || 'var(--mario-green, #349439)',
        github_url: values.github_url,
        project_context: values.project_context,
        organization_id: values.organization_id || null,
        tech_stack: values.tech_stack || [],
        tags: values.tags || [],
        default_branch: values.default_branch?.trim() || 'main',
        claude_md: values.claude_md || '',
        feishu_group_linked: !!values.feishu_group_linked,
        feishu_chat_id: values.feishu_chat_id?.trim() || null,
        feishu_group_name: values.feishu_group_name?.trim() || null,
        urls: (values.urls || [])
          .filter((item: any) => item && item.url && String(item.url).trim())
          .map((item: any, index: number) => ({
            environment: (item.environment || 'other') as ProjectUrlEnvironment,
            label: item.label || '',
            url: String(item.url).trim(),
            description: item.description || '',
            is_primary: !!item.is_primary,
            sort_order: index,
          })),
      }

      if (id) {
        await updateProject(parseInt(id), projectData)
        message.success(tp('messages.updateSuccess'))
        navigate(`/todo-for-ai/pages/projects/${id}`)
      } else {
        const result = await createProject(projectData)
        if (result) {
          message.success(tp('messages.createSuccess'))
          navigate(`/todo-for-ai/pages/projects/${result.id}`)
        }
      }
    } catch (error) {
      console.error('提交失败:', error)
      message.error(getErrorMessage(error, tp('messages.loadFailed')))
    }
  }

  const handleCancel = () => {
    navigate(-1)
  }

  return (
    <div style={{ padding: '24px' }}>
      <Card title={id ? tp('title.edit') : tp('title.create')}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          disabled={loading}
          initialValues={{
            tech_stack: [],
            tags: [],
            default_branch: 'main',
            urls: [],
            feishu_group_linked: false,
          }}
        >
          <Divider orientation="left" plain>{tp('sections.basicInfo')}</Divider>

          <Form.Item
            label={<FieldTips label={tp('form.name.label')} tipId="project.form.name" template="{{term:project}} 名称显示在列表、看板与通知里。" />}
            name="name"
            rules={[{ required: true, message: tp('form.name.required') }]}
            extra={<TermText text={tp('form.name.hint')} />}
          >
            <Input placeholder={tp('form.name.placeholder')} />
          </Form.Item>

          <Form.Item
            label={<FieldTips label={tp('form.organization.label')} tipId="project.form.organization" template="{{term:organization}} 项目归属的组织，决定成员可见范围。" />}
            name="organization_id"
            extra={<TermText text={tp('form.organization.hint')} />}
          >
            <Select
              allowClear
              placeholder={tp('form.organization.placeholder')}
              options={organizations.map((item) => ({
                label: item.name,
                value: item.id
              }))}
            />
          </Form.Item>

          <Form.Item
            label={<FieldTips label={tp('form.description.label')} tipId="project.form.description" content="项目简介：说明目标与范围，Agent 读取任务时会参考。" />}
            name="description"
            extra={<TermText text={tp('form.description.hint')} />}
          >
            <Input.TextArea rows={4} placeholder={tp('form.description.placeholder')} />
          </Form.Item>

          <Form.Item
            label={<FieldTips label={tp('form.color.label')} tipId="project.form.color" template="{{term:projectColor}}" />}
            name="color"
            extra={<TermText text={tp('form.color.hint')} />}
          >
            <Input type="color" />
          </Form.Item>

          <Divider orientation="left" plain>{tp('sections.linkConfig')}</Divider>

          <Form.Item
            label={<FieldTips label={tp('form.githubUrl.label')} tipId="project.form.githubUrl" content="代码仓库地址：Agent 完成任务后会从这里拉代码、提交分支与开 PR。" />}
            name="github_url"
            extra={<TermText text={tp('form.githubUrl.hint')} />}
          >
            <Input placeholder={tp('form.githubUrl.placeholder')} />
          </Form.Item>

          <Form.Item
            label={<FieldTips label={tp('form.defaultBranch.label')} tipId="project.form.defaultBranch" content="默认分支：Agent 提交改动时基于该分支创建任务分支。" />}
            name="default_branch"
            extra={<TermText text={tp('form.defaultBranch.hint')} />}
            rules={[
              {
                pattern: /^[^\s/][^\s]*$/,
                message: tp('form.defaultBranch.invalid'),
              },
            ]}
          >
            <Input placeholder={tp('form.defaultBranch.placeholder')} />
          </Form.Item>

          <Form.Item
            label={tp('form.urls.label')}
            extra={<TermText text={tp('form.urls.hint')} />}
          >
            <Form.List name="urls">
              {(fields, { add, remove }) => (
                <>
                  {fields.length === 0 && (
                    <div style={{ color: '#8c8c8c', marginBottom: 8 }}>
                      {tp('form.urls.empty')}
                    </div>
                  )}
                  {fields.map(({ key, name, ...restField }) => (
                    <div
                      key={key}
                      style={{
                        border: '1px solid #f0f0f0',
                        borderRadius: 8,
                        padding: 12,
                        marginBottom: 10,
                      }}
                    >
                      <Row gutter={12}>
                        <Col xs={24} md={5}>
                          <Form.Item
                            {...restField}
                            label={tp('form.urls.environmentLabel')}
                            name={[name, 'environment']}
                            rules={[{
                              required: true,
                              message: tp('form.urls.environmentLabel'),
                            }]}
                            style={{ marginBottom: 8 }}
                          >
                            <Select options={environmentOptions} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={5}>
                          <Form.Item
                            {...restField}
                            label={tp('form.urls.labelLabel')}
                            name={[name, 'label']}
                            style={{ marginBottom: 8 }}
                          >
                            <Input placeholder={tp('form.urls.labelPlaceholder')} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={9}>
                          <Form.Item
                            {...restField}
                            label={tp('form.urls.urlLabel')}
                            name={[name, 'url']}
                            rules={[
                              { required: true, message: tp('form.urls.urlRequired') },
                              {
                                pattern: /^https?:\/\//i,
                                message: tp('form.urls.invalidUrl'),
                              },
                            ]}
                            style={{ marginBottom: 8 }}
                          >
                            <Input placeholder={tp('form.urls.urlPlaceholder')} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} md={3}>
                          <Form.Item
                            {...restField}
                            label={tp('form.urls.primaryLabel')}
                            name={[name, 'is_primary']}
                            valuePropName="checked"
                            tooltip={tp('form.urls.primaryHint')}
                            style={{ marginBottom: 8 }}
                          >
                            <Switch size="small" />
                          </Form.Item>
                        </Col>
                        <Col
                          xs={12}
                          md={2}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-end',
                            justifyContent: 'flex-start',
                            paddingBottom: 16,
                          }}
                        >
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => remove(name)}
                            aria-label={tp('form.urls.remove')}
                            title={tp('form.urls.remove')}
                          />
                        </Col>
                      </Row>
                      <Form.Item
                        {...restField}
                        label={tp('form.urls.descriptionLabel')}
                        name={[name, 'description']}
                        style={{ marginBottom: 0 }}
                      >
                        <Input placeholder={tp('form.urls.descriptionPlaceholder')} />
                      </Form.Item>
                    </div>
                  ))}
                  <Button
                    type="dashed"
                    onClick={() => add({
                      environment: 'test',
                      label: '',
                      url: '',
                      description: '',
                      is_primary: false,
                    })}
                    icon={<PlusOutlined />}
                    block
                  >
                    {tp('form.urls.add')}
                  </Button>
                </>
              )}
            </Form.List>
          </Form.Item>

          <Divider orientation="left" plain>{tp('form.feishu.sectionLabel')}</Divider>

          <Form.Item
            label={tp('form.feishu.linkedLabel')}
            name="feishu_group_linked"
            valuePropName="checked"
            extra={<TermText text={tp('form.feishu.linkedHint')} />}
          >
            <Switch />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item
                label={tp('form.feishu.groupNameLabel')}
                name="feishu_group_name"
              >
                <Input placeholder={tp('form.feishu.groupNamePlaceholder')} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                label={tp('form.feishu.chatIdLabel')}
                name="feishu_chat_id"
                extra={<TermText text={tp('form.feishu.chatIdHint')} />}
              >
                <Input placeholder={tp('form.feishu.chatIdPlaceholder')} />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" plain>{tp('sections.projectContext')}</Divider>

          <Form.Item
            label={tp('form.techStack.label')}
            name="tech_stack"
            extra={<TermText text={tp('form.techStack.hint')} />}
          >
            <Select
              mode="tags"
              tokenSeparators={[',']}
              placeholder={tp('form.techStack.placeholder')}
              options={TECH_STACK_OPTIONS}
            />
          </Form.Item>

          <Form.Item
            label={tp('form.tags.label')}
            name="tags"
            extra={<TermText text={tp('form.tags.hint')} />}
          >
            <Select
              mode="tags"
              tokenSeparators={[',']}
              placeholder={tp('form.tags.placeholder')}
            />
          </Form.Item>

          <Form.Item
            label={<FieldTips label={tp('form.claudeMd.label')} template="项目级 CLAUDE.md 会随任务一起下发给 Agent：写清编码规范、目录约定与常用命令，Agent 执行时据此对齐本项目的做法。" />}
            name="claude_md"
            extra={<TermText text={tp('form.claudeMd.hint')} />}
          >
            <Input.TextArea
              rows={8}
              placeholder={tp('form.claudeMd.placeholder')}
              style={{ fontFamily: 'monospace' }}
            />
          </Form.Item>

          <Form.Item
            label={tp('form.projectContext.label')}
            name="project_context"
            extra={<TermText text={tp('form.projectContext.hint')} />}
          >
            <Input.TextArea rows={6} placeholder={tp('form.projectContext.placeholder')} />
          </Form.Item>

          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <Form.Item>
              <Space>
                <Button onClick={handleCancel}>
                  {tp('buttons.back')}
                </Button>
                <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
                  {id ? tp('buttons.update') : tp('buttons.create')}
                </Button>
              </Space>
            </Form.Item>
          </div>
        </Form>
      </Card>
    </div>
  )
}

export default CreateProject
