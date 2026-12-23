import { useEffect, useMemo, useState } from 'react'
import {
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Pagination,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd'
import {
  AppstoreOutlined,
  EditOutlined,
  OrderedListOutlined,
  PlusOutlined,
  RobotOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import type { WorkspaceAgent as Agent, WorkspaceAgentStatus as AgentStatus } from '../../api/agents/types'
import { resolveUserAvatarSrc } from '../../utils/defaultAvatars'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import { AgentWorkspaceActivityCenter } from './components/AgentWorkspaceActivityCenter'
import AgentStatusPanel from '../../components/AgentStatusPanel'
import ApprovalQueue from '../../components/ApprovalQueue'
import { AgentTaskMonitor } from '../../components/AgentTaskMonitor'
import AgentTeamManager from '../../components/AgentTeamManager.js'
import AuditTrail from '../../components/AuditTrail.js'
import GovernanceRuleEditor from '../../components/GovernanceRuleEditor.js'
import ReviewQueue from '../../components/ReviewQueue.js'
import { useAgentsPage } from './hooks/useAgentsPage'
import {
  loadAgentsViewModeFromIndexedDb,
  saveAgentsViewModeToIndexedDb,
  type AgentsViewMode,
} from './storage'
import { statusColorMap, type WorkspaceTabKey } from './utils'
import './AgentsPage.css'
import { PageIntro } from '../../components/common/PageIntro'
import {
  Tips,
  TipsTitle,
  TipsText,
  TipsList,
  TipsCallout,
} from '../../components/common/Tips'

const { Text } = Typography

function CollaborationTipsContent() {
  return (
    <div>
      <TipsTitle level={2} tone="info">协作中心看什么？</TipsTitle>
      <TipsText>
        把多个 Agent 的<strong>运行状态</strong>、<strong>任务进度</strong>与<strong>人工审批</strong>集中在一页。
      </TipsText>
      <TipsList
        items={[
          { label: 'Agent 状态', desc: '查看在线、忙碌或异常', tone: 'success' },
          { label: '任务监控', desc: '追踪执行进度与耗时', tone: 'info' },
          { label: '审批队列', desc: '处理高风险或敏感操作', tone: 'warning' },
        ]}
      />
      <TipsCallout tone="warning" title="不会自动放行">
        <TipsText italic>高风险或敏感操作会在这里等待人工决定，Agent 会暂停继续执行。</TipsText>
      </TipsCallout>
    </div>
  )
}

export default function AgentsPage() {
  const { tp, tc, pageTitle, pageSubtitle } = usePageTranslation('agents')
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState<AgentsViewMode>('list')
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTabKey>('agents')

  const {
    workspaces,
    workspaceId,
    setWorkspaceId,
    agents,
    agentsPagination,
    agentSearchInput,
    updateAgentSearchInput,
    applyAgentSearch,
    agentStatusFilter,
    updateAgentStatusFilter,
    ownershipFilter,
    updateOwnershipFilter,
    updateAgentPage,
    loading,
    revokeAgent,
  } = useAgentsPage()

  useEffect(() => {
    let active = true
    void loadAgentsViewModeFromIndexedDb().then((mode) => {
      if (active) {
        setViewMode(mode)
      }
    })

    return () => {
      active = false
    }
  }, [])

  const workspaceOptions = useMemo(
    () => workspaces.map((item) => ({ label: item.name, value: item.id })),
    [workspaces]
  )

  const toAgentDetail = (agentId: number) => {
    navigate(`/todo-for-ai/pages/agents/${agentId}/overview${workspaceId ? `?workspace_id=${workspaceId}` : ''}`)
  }

  const listCard = (
    <Card
      style={{ marginBottom: 16 }}
      title={
        <Space size={4}>
          {tp('table.title')}
          <Tips term="agent" />
        </Space>
      }
      extra={
        <Space wrap>
          <Input.Search
            allowClear
            value={agentSearchInput}
            placeholder={tp('table.search', { defaultValue: 'Search agent name/display name' })}
            onChange={(event) => updateAgentSearchInput(event.target.value)}
            onSearch={applyAgentSearch}
            style={{ width: 280 }}
            className="agents-page__search-input"
          />
          <Select
            allowClear
            value={agentStatusFilter || undefined}
            placeholder={tp('table.statusFilter', { defaultValue: 'Status' })}
            options={[
              { value: 'active', label: tp('form.status.active') },
              { value: 'inactive', label: tp('form.status.inactive') },
              { value: 'revoked', label: tp('form.status.revoked') },
            ]}
            onChange={(value) => updateAgentStatusFilter((value || '') as AgentStatus | '')}
            style={{ width: 160 }}
            className="agents-page__filter-select"
          />
          <Select
            value={ownershipFilter}
            options={[
              { value: 'all', label: tp('ownership.all', { defaultValue: 'All Agents' }) },
              { value: 'mine', label: tp('ownership.mine', { defaultValue: 'My Agents' }) },
              { value: 'collaborating', label: tp('ownership.collaborating', { defaultValue: 'Collaborating' }) },
            ]}
            onChange={(value) => updateOwnershipFilter(value as 'all' | 'mine' | 'collaborating')}
            style={{ width: 160 }}
            className="agents-page__filter-select"
          />
          <Text type="secondary">
            {tp('table.totalCount', { defaultValue: '{{count}} total', count: agentsPagination.total })}
          </Text>
        </Space>
      }
    >
      {viewMode === 'list' ? (
        <Table<Agent>
          rowKey="id"
          loading={loading}
          dataSource={agents}
          className="agents-page__table"
          pagination={{
            current: agentsPagination.page,
            pageSize: agentsPagination.per_page,
            total: agentsPagination.total,
            showSizeChanger: true,
            className: 'agents-page__pagination',
          }}
          onChange={(pagination) => {
            updateAgentPage(pagination.current || 1, pagination.pageSize || agentsPagination.per_page)
          }}
          onRow={(record) => ({
            onClick: () => toAgentDetail(record.id),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: (
                <Space size={4}>
                  {tp('table.agent')}
                  <Tips content="一个 Agent 就是一个可被调度的智能体实例。点击整行可进入它的概览、能力、运行记录与配置。" />
                </Space>
              ),
              key: 'name',
              render: (_, row) => (
                <Space align="center">
                  <Avatar
                    src={resolveUserAvatarSrc(row.avatar_url, row.name)}
                    size={40}
                    style={{ backgroundColor: '#00b96b' }}
                  >
                    {row.display_name?.charAt(0) || row.name.charAt(0)}
                  </Avatar>
                  <div>
                    <Space size={4}>
                      <div style={{ fontWeight: 600 }}>{row.display_name || row.name}</div>
                      {row.is_owner && (
                        <Tag color="gold" className="agents-page__tag agents-page__tag--owner" style={{ fontSize: 11, padding: '0 4px', lineHeight: '16px' }}>
                          {tp('ownership.owner', { defaultValue: 'Owner' })}
                        </Tag>
                      )}
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }}>#{row.id}</Text>
                  </div>
                </Space>
              ),
            },
            {
              title: tp('table.status'),
              dataIndex: 'status',
              key: 'status',
              width: 120,
              render: (value: string) => <Tag color={statusColorMap[value] || 'default'}>{value}</Tag>,
            },
            {
              title: (
                <Space size={4}>
                  {tp('table.capabilities')}
                  <Tips term="agentCapability" />
                </Space>
              ),
              key: 'capability_tags',
              render: (_, row) => (
                <Space wrap>
                  {(row.capability_tags || []).slice(0, 4).map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </Space>
              ),
            },
            {
              title: (
                <Space size={4}>
                  {tp('table.actions')}
                  <Tips content="查看详情、编辑配置，或撤销（停用）该 Agent。撤销后它将不再被分配新任务，但历史记录保留。" />
                </Space>
              ),
              key: 'actions',
              width: 300,
              render: (_, row) => (
                <Space>
                  <Button
                    type="text"
                    icon={<RobotOutlined />}
                    className="agents-page__action-btn agents-page__action-btn--primary"
                    onClick={(event) => {
                      event.stopPropagation()
                      toAgentDetail(row.id)
                    }}
                  >
                    {tp('table.viewDetail', { defaultValue: 'Detail' })}
                  </Button>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    className="agents-page__action-btn agents-page__action-btn--edit"
                    onClick={(event) => {
                      event.stopPropagation()
                      navigate(
                        `/todo-for-ai/pages/agents/${row.id}/edit${workspaceId ? `?workspace_id=${workspaceId}` : ''}`
                      )
                    }}
                  >
                    {tp('table.edit')}
                  </Button>

                  <Popconfirm
                    title={tp('table.revokeConfirmTitle')}
                    description={tp('table.revokeConfirmDesc')}
                    okText={tp('table.revoke')}
                    cancelText={tp('form.cancel')}
                    onConfirm={() => revokeAgent(row.id)}
                  >
                    <span onClick={(event) => event.stopPropagation()}>
                      <Button
                        type="text"
                        danger
                        icon={<StopOutlined />}
                        className="agents-page__action-btn agents-page__action-btn--danger"
                        disabled={row.status === 'revoked'}
                      >
                        {tp('table.revoke')}
                      </Button>
                    </span>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      ) : agents.length === 0 && !loading ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} className="agents-page__empty" />
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size={16}>
          <Row gutter={[16, 16]}>
            {agents.map((row) => (
              <Col key={row.id} xs={24} sm={12} lg={8} xl={6}>
                <Card
                  hoverable
                  onClick={() => toAgentDetail(row.id)}
                  className="agents-page__card"
                  actions={[
                    <Button
                      key="detail"
                      type="text"
                      icon={<RobotOutlined />}
                      className="agents-page__action-btn agents-page__action-btn--primary"
                      onClick={(event) => {
                        event.stopPropagation()
                        toAgentDetail(row.id)
                      }}
                    >
                      {tp('table.viewDetail', { defaultValue: 'Detail' })}
                    </Button>,
                    <Button
                      key="edit"
                      type="text"
                      icon={<EditOutlined />}
                      className="agents-page__action-btn agents-page__action-btn--edit"
                      onClick={(event) => {
                        event.stopPropagation()
                        navigate(
                          `/todo-for-ai/pages/agents/${row.id}/edit${workspaceId ? `?workspace_id=${workspaceId}` : ''}`
                        )
                      }}
                    >
                      {tp('table.edit')}
                    </Button>,
                    <Popconfirm
                      key="revoke"
                      title={tp('table.revokeConfirmTitle')}
                      description={tp('table.revokeConfirmDesc')}
                      okText={tp('table.revoke')}
                      cancelText={tp('form.cancel')}
                      onConfirm={(event) => {
                        event?.stopPropagation()
                        return revokeAgent(row.id)
                      }}
                    >
                      <Button
                        type="text"
                        danger
                        icon={<StopOutlined />}
                        className="agents-page__action-btn agents-page__action-btn--danger"
                        onClick={(event) => event.stopPropagation()}
                        disabled={row.status === 'revoked'}
                      >
                        {tp('table.revoke')}
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  <Space align="start" style={{ marginBottom: 12 }}>
                    <Avatar
                      src={resolveUserAvatarSrc(row.avatar_url, row.name)}
                      size={48}
                      style={{ backgroundColor: '#00b96b' }}
                    >
                      {row.display_name?.charAt(0) || row.name.charAt(0)}
                    </Avatar>
                    <div style={{ minWidth: 0 }}>
                      <Space size={4} wrap>
                        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                          {row.display_name || row.name}
                        </div>
                        {row.is_owner && (
                          <Tag color="gold" style={{ fontSize: 11, padding: '0 4px', lineHeight: '16px' }}>
                            {tp('ownership.owner', { defaultValue: 'Owner' })}
                          </Tag>
                        )}
                      </Space>
                      <Text type="secondary" style={{ fontSize: 12 }}>#{row.id}</Text>
                    </div>
                  </Space>

                  <div style={{ marginTop: 12 }}>
                    <Tag color={statusColorMap[row.status] || 'default'}>{row.status}</Tag>
                  </div>

                  <Space wrap style={{ marginTop: 12 }}>
                    {(row.capability_tags || []).slice(0, 6).map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Pagination
              current={agentsPagination.page}
              pageSize={agentsPagination.per_page}
              total={agentsPagination.total}
              showSizeChanger
              onChange={(page, pageSize) => updateAgentPage(page, pageSize)}
            />
          </div>
        </Space>
      )}
    </Card>
  )

  return (
    <div className="page-container">
      <PageIntro storageKey="page-intro:agents:v2" title={tc('pageIntro.agents.title')} description={tc('pageIntro.agents.desc')} />
      <div style={{ marginBottom: 16 }}>
        <Space align="center" style={{ width: '100%', justifyContent: 'space-between' }}>
          <div>
            <Typography.Title level={2} className="page-title" style={{ marginBottom: 8 }}>
              {pageTitle}
            </Typography.Title>
            <Typography.Paragraph className="page-description" style={{ marginBottom: 0 }}>
              {pageSubtitle}
            </Typography.Paragraph>
          </div>

          <Space>
            <Space>
              <Text type="secondary">
                {tp('viewMode.label')}
                <Tips content="列表视图适合按表格批量查看与筛选；卡片视图以卡片形式展示每个 Agent 的状态与主要操作，适合快速浏览。" />
              </Text>
              <Segmented<AgentsViewMode>
                value={viewMode}
                onChange={(value) => {
                  setViewMode(value)
                  void saveAgentsViewModeToIndexedDb(value)
                }}
                options={[
                  {
                    value: 'list',
                    label: (
                      <Space size={6}>
                        <OrderedListOutlined />
                        {tp('viewMode.list')}
                      </Space>
                    ),
                  },
                  {
                    value: 'card',
                    label: (
                      <Space size={6}>
                        <AppstoreOutlined />
                        {tp('viewMode.card')}
                      </Space>
                    ),
                  },
                ]}
              />
            </Space>
            <Space size={4}>
              <Tips label={tp('form.workspace')} term="workspace" />
              <Select
                placeholder={tp('form.workspace')}
                value={workspaceId || undefined}
                options={workspaceOptions}
                style={{ minWidth: 240 }}
                onChange={(value) => setWorkspaceId(value)}
              />
            </Space>
            <Tips content="创建一个新的 Agent：填写名称、工作区和能力标签后即可加入当前工作区。未选择工作区时不可创建。" placement="bottom">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() =>
                  navigate(
                    `/todo-for-ai/pages/agents/create${workspaceId ? `?workspace_id=${workspaceId}` : ''}`
                  )
                }
                disabled={!workspaceId}
              >
                {tp('form.create')}
              </Button>
            </Tips>
          </Space>
        </Space>
      </div>

      <Tabs
        activeKey={workspaceTab}
        onChange={(key) => setWorkspaceTab(key as WorkspaceTabKey)}
        items={[
          {
            key: 'agents',
            label: (
              <Space size={4}>
                {tp('workspaceTabs.agents', { defaultValue: 'Agent List' })}
                <Tips content="管理当前工作区下的全部 Agent：搜索、按状态/所有权筛选、切换列表或卡片视图，并进入详情或编辑。" />
              </Space>
            ),
            children: listCard,
          },
          {
            key: 'activity_center',
            label: (
              <Space size={4}>
                {tp('workspaceTabs.activityCenter', { defaultValue: 'Activity Center' })}
                <Tips content="集中查看工作区内 Agent 的实时活动与事件流，包括任务执行、协作、审批与风险事件。" />
              </Space>
            ),
            children: <AgentWorkspaceActivityCenter workspaceId={workspaceId} />,
          },
          {
            key: 'collaboration',
            label: (
              <Space size={4}>
                协作中心
                <Tips tone="info" overlay={<CollaborationTipsContent />} />
              </Space>
            ),
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <Card
                  title={
                    <Space size={4}>
                      Agent 状态
                      <Tips content="展示当前工作区内各 Agent 的实时状态、活跃任务数与资源占用，便于快速发现异常或空闲的 Agent。" />
                    </Space>
                  }
                  size="small"
                  className="flat-card"
                >
                  <AgentStatusPanel workspaceId={workspaceId} />
                </Card>
                <Card
                  title={
                    <Space size={4}>
                      任务监控
                      <Tips content="查看当前活跃任务、今日完成/失败数量以及平均耗时，进度条表示任务完成比例。" />
                    </Space>
                  }
                  size="small"
                  className="flat-card"
                >
                  <AgentTaskMonitor workspaceId={workspaceId} />
                </Card>
                <Card
                  title={
                    <Space size={4}>
                      审批队列
                      <Tips content="列出等待人工审批的高风险或敏感操作，可按类型、风险和敏感级别判断是否放行。" />
                    </Space>
                  }
                  size="small"
                  className="flat-card"
                >
                  <ApprovalQueue workspaceId={workspaceId} />
                </Card>
              </div>
            ),
          },
          {
            key: 'teams',
            label: (
              <Space size={4}>
                团队管理
                <Tips content="团队用于把多个 Agent 组织起来按策略协作，例如顺序、并行、MapReduce、辩论或投票。" />
              </Space>
            ),
            children: workspaceId ? <AgentTeamManager workspaceId={workspaceId} /> : null,
          },
          {
            key: 'audit',
            label: (
              <Space size={4}>
                审计日志
                <Tips content="记录工作区内 Agent 的关键操作与治理事件，可按级别过滤，并配置治理规则与风险阈值。" />
              </Space>
            ),
            children: workspaceId ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <AuditTrail workspaceId={workspaceId} />
                <GovernanceRuleEditor workspaceId={workspaceId} />
              </div>
            ) : null,
          },
          {
            key: 'review',
            label: (
              <Space size={4}>
                输出审查
                <Tips content="集中查看需要人工审查的 Agent 产出，确认无误后再放行或驳回。" />
              </Space>
            ),
            children: workspaceId ? <ReviewQueue workspaceId={workspaceId} /> : null,
          },
        ]}
      />
    </div>
  )
}
