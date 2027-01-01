import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd'
import { SaveOutlined, RobotOutlined } from '@ant-design/icons'
import type { PersonalAgentProfile, UpdatePersonalAgentInput } from '../../api/personalAgent'
import { projectsApi, type Project } from '../../api/projects'
import { ColumnTips, TermText, Tips } from '../../components/common'

const { Text, Paragraph } = Typography

/** 人格预设：普通用户写不出好人格，给四档「追加规则」直接选。 */
const PERSONA_PRESETS = [
  { value: 'brief', label: '极简优先', hint: '先一句话结论，再最多三条要点' },
  { value: 'professional', label: '专业严谨', hint: '结论先行、论据分层，数据标来源' },
  { value: 'warm', label: '温和体贴', hint: '先回应处境，语气口语化、并肩感' },
  { value: 'playful', label: '轻松活泼', hint: '比喻调侃可以有，事实步骤必须准' },
]

const SKILLS = [
  { key: 'tasks', label: '任务', hint: '建/改/查/完成任务' },
  { key: 'reminders', label: '提醒', hint: '设/列/取消到点提醒' },
  { key: 'inbox', label: '收件箱', hint: '未读私信、待决委托' },
  { key: 'memory', label: '记忆', hint: '按关键词召回个人记忆' },
]

interface Props {
  profile: PersonalAgentProfile | null
  onSave: (data: UpdatePersonalAgentInput) => Promise<unknown>
}

export default function ProfileCard({ profile, onSave }: Props) {
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])

  useEffect(() => {
    if (!profile) return
    const policy = profile.delegation_policy || {}
    const settings = (profile.settings || {}) as Record<string, unknown>
    const preset = settings.persona_preset
    const savedSkills = (settings.skills || {}) as Record<string, unknown>
    form.setFieldsValue({
      display_name: profile.display_name || profile.agent?.name || '',
      persona: profile.persona || '',
      language: profile.language || 'zh-CN',
      timezone: profile.timezone || '',
      default_project_id: profile.default_project_id ?? undefined,
      auto_accept_delegations: profile.auto_accept_delegations,
      is_enabled: profile.is_enabled,
      persona_preset: typeof preset === 'string' && preset ? preset : undefined,
      skills: SKILLS.reduce<Record<string, boolean>>((acc, skill) => {
        // 缺省视为开启（与后端 resolve_skills 一致）
        const raw = savedSkills[skill.key]
        acc[skill.key] = typeof raw === 'boolean' ? raw : true
        return acc
      }, {}),
      require_note: Boolean(policy.require_note),
      max_pending_delegations: policy.max_pending_delegations ?? undefined,
      max_active_assignments: policy.max_active_assignments ?? undefined,
      allowed_user_ids: Array.isArray(policy.allowed_user_ids)
        ? (policy.allowed_user_ids as unknown[]).map((id) => String(id))
        : [],
    })
  }, [profile, form])

  useEffect(() => {
    projectsApi
      .getProjects({ per_page: 100 })
      .then((res) => setProjects(res?.data || []))
      .catch(() => setProjects([]))
  }, [])

  const ownProjects = useMemo(
    () => projects.filter((project) => !profile || project.owner_id === profile.user_id),
    [projects, profile],
  )

  const handleFinish = async (values: Record<string, unknown>) => {
    setSaving(true)
    try {
      const payload: UpdatePersonalAgentInput = {
        display_name: String(values.display_name || '').trim(),
        persona: String(values.persona || '').trim() || undefined,
        language: String(values.language || 'zh-CN'),
        timezone: String(values.timezone || '').trim() || undefined,
        auto_accept_delegations: Boolean(values.auto_accept_delegations),
        is_enabled: Boolean(values.is_enabled),
      }
      payload.default_project_id = values.default_project_id
        ? Number(values.default_project_id)
        : null

      // 保留策略中未在表单暴露的键（如 blocked_user_ids / allowed_workspace_ids）
      const policy: Record<string, unknown> = { ...(profile?.delegation_policy || {}) }
      const setOrDelete = (key: string, value: unknown) => {
        if (value === undefined || value === null || value === '') {
          delete policy[key]
        } else {
          policy[key] = value
        }
      }
      setOrDelete('require_note', Boolean(values.require_note))
      setOrDelete('max_pending_delegations',
        values.max_pending_delegations === undefined || values.max_pending_delegations === null
          ? undefined
          : Number(values.max_pending_delegations))
      setOrDelete('max_active_assignments',
        values.max_active_assignments === undefined || values.max_active_assignments === null
          ? undefined
          : Number(values.max_active_assignments))
      const allowedUserIds = Array.isArray(values.allowed_user_ids)
        ? (values.allowed_user_ids as unknown[])
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0)
        : []
      setOrDelete('allowed_user_ids', allowedUserIds.length ? allowedUserIds : undefined)
      payload.delegation_policy = policy

      // settings 是整块替换：先拿旧值，只覆盖本次表单管理的键（persona_preset /
      // skills），否则保存人格会把主动推送（push）等其它设置一起抹掉。
      const settings = { ...((profile?.settings || {}) as Record<string, unknown>) }
      const preset = values.persona_preset
      if (typeof preset === 'string' && preset) {
        settings.persona_preset = preset
      } else {
        delete settings.persona_preset
      }
      const skillValues = (values.skills || {}) as Record<string, unknown>
      settings.skills = SKILLS.reduce<Record<string, boolean>>((acc, skill) => {
        acc[skill.key] = Boolean(skillValues[skill.key])
        return acc
      }, {})
      payload.settings = settings

      await onSave(payload)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      title={
        <Space>
          <RobotOutlined style={{ color: '#1677ff' }} />
          <ColumnTips label="我的 Personal Agent" term="agent" />
          {profile?.agent ? (
            <Tips term="agent" size="small">
              <Tag color="blue" style={{ borderRadius: 4 }}>
                Agent {String(profile.agent.id).slice(0, 8)}
              </Tag>
            </Tips>
          ) : null}
        </Space>
      }
      style={{ borderRadius: 8 }}
      extra={profile?.created ? <Tag color="green">本次自动创建</Tag> : null}
    >
      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
        <TermText text="这是属于你的私人代理：它持有你的人格与偏好记忆，可以代表你与其他同事的 Personal Agent 私信、委托任务。人格会同步到 Agent soul，供运行时注入。" only={['agent', 'soul']} />
      </Paragraph>
      <Form form={form} layout="vertical" onFinish={handleFinish} disabled={!profile}>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item
              name="display_name"
              label="展示名称"
              rules={[{ required: true, message: '请填写展示名称' }]}
            >
              <Input placeholder="例如：小艾" maxLength={128} />
            </Form.Item>
          </Col>
          <Col xs={24} md={6}>
            <Form.Item name="language" label="语言">
              <Select
                options={[
                  { value: 'zh-CN', label: '简体中文' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={6}>
            <Form.Item name="timezone" label="时区">
              <Input placeholder="Asia/Shanghai" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item
          name="persona_preset"
          label="人格预设"
          extra="给普通用户的四档风格选项；留空则只用下面的自述"
        >
          <Select
            allowClear
            placeholder="选择一种说话风格（可选）"
            options={PERSONA_PRESETS.map((preset) => ({
              value: preset.value,
              label: `${preset.label} · ${preset.hint}`,
            }))}
          />
        </Form.Item>
        <Form.Item name="persona" label="人格 / 自述" extra="会作为 soul 注入运行时上下文">
          <Input.TextArea
            rows={3}
            maxLength={2000}
            showCount
            placeholder="例如：冷静、严谨，先给结论再给风险，偏好表格化输出。"
          />
        </Form.Item>
        <Divider orientation="left" plain style={{ marginTop: 8 }}>
          技能
        </Divider>
        <Row gutter={16}>
          {SKILLS.map((skill) => (
            <Col xs={12} md={6} key={skill.key}>
              <Form.Item
                name={['skills', skill.key]}
                label={skill.label}
                valuePropName="checked"
                extra={skill.hint}
              >
                <Switch />
              </Form.Item>
            </Col>
          ))}
        </Row>
        <Row gutter={16} align="middle">
          <Col xs={24} md={10}>
            <Form.Item name="default_project_id" label="默认项目">
              <Select
                allowClear
                placeholder="个人任务默认落点（可选）"
                options={ownProjects.map((project) => ({
                  value: project.id,
                  label: project.name,
                }))}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={7}>
            <Form.Item
              name="auto_accept_delegations"
              label="自动接受委托"
              valuePropName="checked"
              extra={<TermText text="仍需项目访问权限" only={['permission']} />}
            >
              <Switch />
            </Form.Item>
          </Col>
          <Col xs={12} md={7}>
            <Form.Item name="is_enabled" label="启用" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
        </Row>
        <Divider orientation="left" plain style={{ marginTop: 8 }}>
          委托策略
        </Divider>
        <Row gutter={16} align="middle">
          <Col xs={12} md={7}>
            <Form.Item
              name="require_note"
              label="必须附备注"
              valuePropName="checked"
              extra="对方发起委托时必须说明原因"
            >
              <Switch />
            </Form.Item>
          </Col>
          <Col xs={12} md={8}>
            <Form.Item
              name="max_pending_delegations"
              label="待处理委托上限"
              extra="达到后拒绝新委托；留空不限"
            >
              <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="不限" />
            </Form.Item>
          </Col>
          <Col xs={12} md={9}>
            <Form.Item
              name="max_active_assignments"
              label="活跃分配上限"
              extra="含进行中的任务；留空不限"
            >
              <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="不限" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item
          name="allowed_user_ids"
          label="允许的来源用户 ID"
          extra="留空表示同工作区用户均可发起；输入后按回车添加"
        >
          <Select
            mode="tags"
            tokenSeparators={[',', ' ']}
            placeholder="例如：12, 34（留空不限制）"
            options={[]}
          />
        </Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
            保存配置
          </Button>
          {profile?.workspace_id ? (
            <Text type="secondary">工作区 #{profile.workspace_id}</Text>
          ) : (
            <Text type="warning">尚未加入组织，记忆与同侪发现不可用</Text>
          )}
        </Space>
      </Form>
    </Card>
  )
}
