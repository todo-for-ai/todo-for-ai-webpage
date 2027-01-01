/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  message,
  Radio,
  Select,
  Space,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import {
  InfoCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { agentAutomationApi, type AgentRunnerConfig, type AutoRunScope } from '../../../../api/agents'
import { organizationsApi } from '../../../../api/organizations'
import { ColumnTips, FieldTips } from '../../../../components/common'
import { usePageTranslation } from '../../../../i18n/hooks/useTranslation'
import type { Agent } from '../../../../api/agents'
import './AgentRuntimeTab.css'

const { Title, Text, Paragraph } = Typography
const { TextArea } = Input

interface AgentRuntimeTabProps {
  workspaceId: number | null
  agent: Agent
  active: boolean
}

import { createRuntimeOptions } from './runtimeOptions'

/** 生效范围的兜底：后端字段缺失时按「组织下全部项目」展示，避免整块信息消失 */
const EMPTY_SCOPE: AutoRunScope = { workspace_id: null, project_ids: [], all_projects: true }

export function AgentRuntimeTab({ workspaceId, agent, active }: AgentRuntimeTabProps) {
  const { tp } = usePageTranslation('agents')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [config, setConfig] = useState<AgentRunnerConfig | null>(null)
  const [scope, setScope] = useState<AutoRunScope | null>(null)
  const [workspaceName, setWorkspaceName] = useState<string | null>(null)
  const [form] = Form.useForm()
  const [isEditing, setIsEditing] = useState(false)

  /** 组织名只用于展示生效范围；拿不到就回退「组织 #id」，不影响配置读写 */
  const loadWorkspaceName = useCallback(async (id: number) => {
    try {
      const org = await organizationsApi.getOrganization(id)
      const name = (org as { name?: string; display_name?: string } | null)?.name
        || (org as { display_name?: string } | null)?.display_name
        || null
      setWorkspaceName(name)
    } catch {
      setWorkspaceName(null)
    }
  }, [])

  /**
   * silent=true 只刷新 config（保存后用），不碰 loading/表单/组织名。
   * 保存后若把整个 Tab 重新置 loading，用户正看的页面会闪成「加载中」，
   * 且 form.setFieldsValue 会把编辑态刚保存的值再抹一遍。
   */
  const loadConfig = useCallback(async (options?: { silent?: boolean }) => {
    if (!workspaceId || !active) {
      return
    }
    const silent = Boolean(options?.silent)
    try {
      if (!silent) setLoading(true)
      const data = await agentAutomationApi.getRunnerConfig(workspaceId, agent.id)
      setConfig(data)
      setScope(data.auto_run_scope ?? null)
      form.setFieldsValue({
        execution_mode: data.execution_mode,
        runner_enabled: data.runner_enabled,
        auto_run_enabled: Boolean(data.auto_run_enabled),
        sandbox_profile: data.sandbox_profile,
        network_mode: data.sandbox_policy?.network_mode || 'whitelist',
        allowed_domains: data.sandbox_policy?.allowed_domains?.join('\n') || '',
      })
      if (!silent) await loadWorkspaceName(workspaceId)
    } catch (error: any) {
      if (!silent) {
        message.error(error?.message || tp('messages.loadFailed', { defaultValue: 'Failed to load runtime config' }))
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [workspaceId, agent.id, active, form, tp, loadWorkspaceName])

  useEffect(() => {
    if (active) {
      void loadConfig()
    }
  }, [active, loadConfig])

  const handleSave = useCallback(async () => {
    if (!workspaceId) {
      return
    }
    try {
      const values = await form.validateFields()
      setSaving(true)

      const allowedDomains = values.allowed_domains
        ? values.allowed_domains.split('\n').map((d: string) => d.trim()).filter(Boolean)
        : []

      await agentAutomationApi.updateRunnerConfig(workspaceId, agent.id, {
        execution_mode: values.execution_mode,
        runner_enabled: values.runner_enabled,
        auto_run_enabled: Boolean(values.auto_run_enabled),
        sandbox_profile: values.sandbox_profile,
        sandbox_policy: {
          network_mode: values.network_mode,
          allowed_domains: allowedDomains,
        },
      })

      message.success(tp('messages.saveSuccess', { defaultValue: 'Runtime config saved successfully' }))
      setIsEditing(false)
      void loadConfig({ silent: true })
    } catch (error: any) {
      if (error?.errorFields) {
        return
      }
      message.error(error?.message || tp('messages.saveFailed', { defaultValue: 'Failed to save runtime config' }))
    } finally {
      setSaving(false)
    }
  }, [workspaceId, agent.id, form, loadConfig, tp])

  // 生效范围展示数据：组织名 + 项目清单；后端 name 为空时回退 ID
  const effectiveScope = scope ?? EMPTY_SCOPE
  const scopeOrganizationLabel = useMemo(() => {
    const id = effectiveScope.workspace_id ?? workspaceId
    if (workspaceName) return workspaceName
    return id ? tp('detail.runtime.fields.autoRunEnabled.organizationFallback', { defaultValue: 'Organization #{id}', id }) : '-'
  }, [effectiveScope.workspace_id, workspaceId, workspaceName, tp])

  const scopeProjects = useMemo(() => {
    const fromScope = effectiveScope.projects ?? []
    const ids = effectiveScope.project_ids ?? []
    if (fromScope.length > 0) {
      return fromScope.map((p) => ({
        id: p.id,
        name: p.name || tp('detail.runtime.fields.autoRunEnabled.projectFallback', { defaultValue: 'Project #{id}', id: p.id }),
      }))
    }
    return ids.map((id) => ({
      id,
      name: tp('detail.runtime.fields.autoRunEnabled.projectFallback', { defaultValue: 'Project #{id}', id }),
    }))
  }, [effectiveScope.projects, effectiveScope.project_ids, tp])

  // 生效范围只读展示：编辑态与查看态共用同一块
  const renderAutoRunScope = useCallback(() => {
    const fieldPrefix = 'detail.runtime.fields.autoRunEnabled'
    const scopeLabel = tp(`${fieldPrefix}.scopeLabel`, { defaultValue: 'Effective Scope' })
    return (
      <div className="agent-runtime-tab__auto-run-scope">
        <Space align="center" size={8}>
          <Text strong>{scopeLabel}</Text>
          <FieldTips label="Effective Scope" term="autoRun" />
        </Space>
        <Descriptions column={1} labelStyle={{ width: 180, fontWeight: 500 }} contentStyle={{ flex: 1 }}>
          <Descriptions.Item label={tp(`${fieldPrefix}.scopeOrganization`, { defaultValue: 'Organization' })}>
            <Tag color="blue">{scopeOrganizationLabel}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label={tp(`${fieldPrefix}.scopeProjectList`, { defaultValue: 'Allowed projects' })}>
            {effectiveScope.all_projects ? (
              <Tag color="green">{tp(`${fieldPrefix}.scopeAllProjects`, { defaultValue: 'All projects' })}</Tag>
            ) : scopeProjects.length > 0 ? (
              <Space size={4} wrap>
                {scopeProjects.map((p) => (
                  <Tag key={p.id}>{p.name}</Tag>
                ))}
              </Space>
            ) : (
              <Text type="secondary">
                {tp(`${fieldPrefix}.scopeNoProject`, { defaultValue: '(no allowed project — scope is empty)' })}
              </Text>
            )}
          </Descriptions.Item>
        </Descriptions>
      </div>
    )
  }, [tp, scopeOrganizationLabel, effectiveScope.all_projects, scopeProjects])

  // Field label with tooltip helper
  const FieldLabel = useCallback(({ translationKey, tooltipKey }: { translationKey: string; tooltipKey: string }) => {
    const label = tp(`detail.runtime.fields.${translationKey}.label`, { defaultValue: translationKey })
    const tooltip = tp(`detail.runtime.fields.${tooltipKey}.tooltip`, { defaultValue: '' })
    return (
      <Space size={4}>
        <span>{label}</span>
        {tooltip && (
          <Tooltip title={tooltip}>
            <InfoCircleOutlined style={{ color: '#8c8c8c', fontSize: 14 }} />
          </Tooltip>
        )}
      </Space>
    )
  }, [tp])

  // Execution mode options with descriptions
  const { executionModeOptions, sandboxProfileOptions, networkModeOptions } = useMemo(() => createRuntimeOptions(tp), [tp])
  const statusBadge = useMemo(() => {
    if (!config) return null
    return config.runner_enabled ? (
      <Badge
        status="success"
        text={tp('detail.runtime.fields.runnerEnabled.enabled', { defaultValue: 'Enabled - Platform manages task execution' })}
      />
    ) : (
      <Badge
        status="default"
        text={tp('detail.runtime.fields.runnerEnabled.disabled', { defaultValue: 'Disabled - Self-managed execution' })}
      />
    )
  }, [config, tp])

  // Get display labels for view mode
  const getExecutionModeDisplay = useCallback((mode?: string) => {
    const option = executionModeOptions.find(o => o.value === mode)
    return option?.label || mode || '-'
  }, [executionModeOptions])

  const getSandboxProfileDisplay = useCallback((profile?: string) => {
    const option = sandboxProfileOptions.find(o => o.value === profile)
    return option?.label || profile || '-'
  }, [sandboxProfileOptions])

  const getNetworkModeDisplay = useCallback((mode?: string) => {
    const option = networkModeOptions.find(o => o.value === mode)
    return option?.label || mode || '-'
  }, [networkModeOptions])

  if (loading) {
    return (
      <div className="agent-runtime-tab__loading">
        <Space direction="vertical" align="center">
          <ReloadOutlined spin />
          <Text type="secondary">{tp('detail.runtime.loading', { defaultValue: 'Loading runtime configuration...' })}</Text>
        </Space>
      </div>
    )
  }

  if (!config) {
    return (
      <div className="agent-runtime-tab__empty">
        <Text type="secondary">{tp('detail.runtime.notConfigured', { defaultValue: 'Runtime not configured' })}</Text>
      </div>
    )
  }

  return (
    <div className="agent-runtime-tab">
      <div className="agent-runtime-tab__header">
        <Space align="center" size={16}>
          <div className="agent-runtime-tab__icon-wrapper">
            <ThunderboltOutlined className="agent-runtime-tab__icon" />
          </div>
          <div>
            <Title level={4} className="agent-runtime-tab__title">
              {tp('detail.runtime.title', { defaultValue: 'Runtime Configuration' })}
            </Title>
            <Text type="secondary">
              {tp('detail.runtime.subtitle', { defaultValue: 'Configure how this agent executes tasks' })}
            </Text>
          </div>
        </Space>
        <Space>
          {isEditing ? (
            <>
              <Button onClick={() => { setIsEditing(false); void loadConfig() }}>
                {tp('actions.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                onClick={handleSave}
              >
                {tp('actions.save', { defaultValue: 'Save' })}
              </Button>
            </>
          ) : (
            <Button type="primary" onClick={() => setIsEditing(true)}>
              {tp('actions.edit', { defaultValue: 'Edit' })}
            </Button>
          )}
        </Space>
      </div>

      {isEditing ? (
        <Form
          form={form}
          layout="vertical"
          className="agent-runtime-tab__form"
        >
          {/* Execution Settings Card */}
          <Card
            title={
              <Space>
                <span>{tp('detail.runtime.sections.execution', { defaultValue: 'Execution Settings' })}</span>
              </Space>
            }
            className="agent-runtime-tab__card"
          >
            {/* Execution Mode */}
            <Form.Item
              name="execution_mode"
              label={<FieldLabel translationKey="executionMode" tooltipKey="executionMode" />}
              rules={[{ required: true, message: 'Please select execution mode' }]}
            >
              <Radio.Group className="agent-runtime-tab__radio-group">
                <Space direction="vertical" size={16}>
                  {executionModeOptions.map(option => (
                    <Radio key={option.value} value={option.value} className="agent-runtime-tab__radio">
                      <div className="agent-runtime-tab__radio-content">
                        <div className="agent-runtime-tab__radio-label">{option.label}</div>
                        <div className="agent-runtime-tab__radio-description">{option.description}</div>
                      </div>
                    </Radio>
                  ))}
                </Space>
              </Radio.Group>
            </Form.Item>

            {/* Runner Enabled */}
            <Form.Item
              name="runner_enabled"
              label={<FieldLabel translationKey="runnerEnabled" tooltipKey="runnerEnabled" />}
              valuePropName="checked"
              className="agent-runtime-tab__switch-item"
            >
              <Switch
                checkedChildren={tp('detail.runtime.status.enabled', { defaultValue: 'Enabled' })}
                unCheckedChildren={tp('detail.runtime.status.disabled', { defaultValue: 'Disabled' })}
              />
            </Form.Item>
          </Card>

          {/* Auto Run Card：自动领取生效范围内的新任务 */}
          <Card
            title={
              <Space>
                {tp('detail.runtime.sections.autoRun', { defaultValue: 'Auto Run' })}
                <ColumnTips label={tp('detail.runtime.sections.autoRun', { defaultValue: 'Auto Run' })} term="autoRun" />
              </Space>
            }
            className="agent-runtime-tab__card"
          >
            <Form.Item
              name="auto_run_enabled"
              label={<FieldLabel translationKey="autoRunEnabled" tooltipKey="autoRunEnabled" />}
              valuePropName="checked"
              className="agent-runtime-tab__switch-item"
              extra={tp('detail.runtime.fields.autoRunEnabled.editHint', { defaultValue: '' })}
            >
              <Switch
                checkedChildren={tp('detail.runtime.fields.autoRunEnabled.enabled', { defaultValue: 'On' })}
                unCheckedChildren={tp('detail.runtime.fields.autoRunEnabled.disabled', { defaultValue: 'Off' })}
              />
            </Form.Item>
            <Form.Item noStyle shouldUpdate>
              {({ getFieldValue }) => (!getFieldValue('runner_enabled') && getFieldValue('auto_run_enabled')) ? (
                <Text type="warning">{tp('detail.runtime.fields.autoRunEnabled.needsRunner', { defaultValue: '' })}</Text>
              ) : null}
            </Form.Item>
            {renderAutoRunScope()}
          </Card>

          {/* Sandbox Configuration Card */}
          <Card
            title={tp('detail.runtime.sections.sandbox', { defaultValue: 'Sandbox Configuration' })}
            className="agent-runtime-tab__card"
          >
            {/* Sandbox Profile */}
            <Form.Item
              name="sandbox_profile"
              label={<FieldLabel translationKey="sandboxProfile" tooltipKey="sandboxProfile" />}
              rules={[{ required: true }]}
            >
              <Select
                className="agent-runtime-tab__select"
                dropdownRender={_menu => (
                  <div className="agent-runtime-tab__select-dropdown">
                    {sandboxProfileOptions.map(option => (
                      <Select.Option key={option.value} value={option.value}>
                        <div className="agent-runtime-tab__select-option">
                          <div className="agent-runtime-tab__select-option-label">{option.label}</div>
                          <div className="agent-runtime-tab__select-option-desc">{option.description}</div>
                        </div>
                      </Select.Option>
                    ))}
                  </div>
                )}
              >
                {sandboxProfileOptions.map(option => (
                  <Select.Option key={option.value} value={option.value}>
                    {option.label}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            {/* Network Mode */}
            <Form.Item
              name="network_mode"
              label={<FieldLabel translationKey="networkMode" tooltipKey="networkMode" />}
            >
              <Select className="agent-runtime-tab__select">
                {networkModeOptions.map(option => (
                  <Select.Option key={option.value} value={option.value}>
                    <Tooltip title={option.description} placement="right">
                      <span>{option.label}</span>
                    </Tooltip>
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            {/* Allowed Domains */}
            <Form.Item
              name="allowed_domains"
              label={<FieldLabel translationKey="allowedDomains" tooltipKey="allowedDomains" />}
              extra={tp('detail.runtime.fields.allowedDomains.help', {
                defaultValue: 'Enter one domain per line. Used when Network Access is set to Whitelist Mode.',
              })}
            >
              <TextArea
                rows={5}
                placeholder={tp('detail.runtime.fields.allowedDomains.placeholder', {
                  defaultValue: 'example.com\napi.example.com',
                })}
                className="agent-runtime-tab__textarea"
              />
            </Form.Item>
          </Card>
        </Form>
      ) : (
        <div className="agent-runtime-tab__view">
          {/* Execution Settings View */}
          <Card
            title={tp('detail.runtime.sections.execution', { defaultValue: 'Execution Settings' })}
            className="agent-runtime-tab__card"
          >
            <Descriptions
              column={1}
              labelStyle={{ width: 180, fontWeight: 500 }}
              contentStyle={{ flex: 1 }}
            >
              <Descriptions.Item
                label={<FieldLabel translationKey="executionMode" tooltipKey="executionMode" />}
              >
                <div className="agent-runtime-tab__value-block">
                  <Tag color="blue" className="agent-runtime-tab__value-tag">
                    {getExecutionModeDisplay(config.execution_mode)}
                  </Tag>
                  <Paragraph className="agent-runtime-tab__value-description">
                    {executionModeOptions.find(o => o.value === config.execution_mode)?.description}
                  </Paragraph>
                </div>
              </Descriptions.Item>

              <Descriptions.Item
                label={<FieldLabel translationKey="runnerEnabled" tooltipKey="runnerEnabled" />}
              >
                {statusBadge}
              </Descriptions.Item>

              <Descriptions.Item
                label={<FieldLabel translationKey="configVersion" tooltipKey="configVersion" />}
              >
                <Tag className="agent-runtime-tab__version-tag">v{config.runner_config_version}</Tag>
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* Auto Run View：开关状态 + 生效范围 */}
          <Card
            title={
              <Space>
                {tp('detail.runtime.sections.autoRun', { defaultValue: 'Auto Run' })}
                <ColumnTips label={tp('detail.runtime.sections.autoRun', { defaultValue: 'Auto Run' })} term="autoRun" />
              </Space>
            }
            className="agent-runtime-tab__card"
          >
            <Descriptions column={1} labelStyle={{ width: 180, fontWeight: 500 }} contentStyle={{ flex: 1 }}>
              <Descriptions.Item
                label={<FieldLabel translationKey="autoRunEnabled" tooltipKey="autoRunEnabled" />}
              >
                {config.auto_run_enabled ? (
                  <Badge
                    status="success"
                    text={tp('detail.runtime.fields.autoRunEnabled.enabled', { defaultValue: 'On - auto-claim new tasks in scope' })}
                  />
                ) : (
                  <Badge
                    status="default"
                    text={tp('detail.runtime.fields.autoRunEnabled.disabled', { defaultValue: 'Off - wait for manual assignment' })}
                  />
                )}
              </Descriptions.Item>
            </Descriptions>
            {renderAutoRunScope()}
          </Card>

          {/* Sandbox Configuration View */}
          <Card
            title={tp('detail.runtime.sections.sandbox', { defaultValue: 'Sandbox Configuration' })}
            className="agent-runtime-tab__card"
          >
            <Descriptions
              column={1}
              labelStyle={{ width: 180, fontWeight: 500 }}
              contentStyle={{ flex: 1 }}
            >
              <Descriptions.Item
                label={<FieldLabel translationKey="sandboxProfile" tooltipKey="sandboxProfile" />}
              >
                <div className="agent-runtime-tab__value-block">
                  <Tag
                    color={config.sandbox_profile === 'strict' ? 'red' : config.sandbox_profile === 'standard' ? 'orange' : 'green'}
                    className="agent-runtime-tab__value-tag"
                  >
                    {getSandboxProfileDisplay(config.sandbox_profile)}
                  </Tag>
                  <Paragraph className="agent-runtime-tab__value-description">
                    {sandboxProfileOptions.find(o => o.value === config.sandbox_profile)?.description}
                  </Paragraph>
                </div>
              </Descriptions.Item>

              <Descriptions.Item
                label={<FieldLabel translationKey="networkMode" tooltipKey="networkMode" />}
              >
                <div className="agent-runtime-tab__value-block">
                  <Tag
                    color={config.sandbox_policy?.network_mode === 'whitelist' ? 'blue' : config.sandbox_policy?.network_mode === 'isolated' ? 'green' : 'orange'}
                    className="agent-runtime-tab__value-tag"
                  >
                    {getNetworkModeDisplay(config.sandbox_policy?.network_mode)}
                  </Tag>
                  <Paragraph className="agent-runtime-tab__value-description">
                    {networkModeOptions.find(o => o.value === config.sandbox_policy?.network_mode)?.description}
                  </Paragraph>
                </div>
              </Descriptions.Item>
            </Descriptions>

            {/* Allowed Domains */}
            {config.sandbox_policy?.allowed_domains && config.sandbox_policy.allowed_domains.length > 0 && (
              <div className="agent-runtime-tab__domains-section">
                <div className="agent-runtime-tab__domains-header">
                  <FieldLabel translationKey="allowedDomains" tooltipKey="allowedDomains" />
                  <span className="agent-runtime-tab__domains-count">
                    ({config.sandbox_policy.allowed_domains.length})
                  </span>
                </div>
                <div className="agent-runtime-tab__domains-list">
                  {config.sandbox_policy.allowed_domains.map((domain, index) => (
                    <Tag key={index} className="agent-runtime-tab__domain-tag">{domain}</Tag>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}

export default AgentRuntimeTab
