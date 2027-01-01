/**
 * 站点联邦页 —— 跨机器 / 跨云 / 跨组织实例的任务协作。
 *
 * 本页是「发起方」的控制台：
 * - 站点身份：本实例的 site_id 与对外地址（对端靠它找到我）；
 * - 对端：登记/配对/撤销（创建时回显一次 inbound_key，必须立刻交给对端）；
 * - 委托：把一份任务快照交给对端执行，可选绑定本地任务接收结果；
 * - 账本：委托状态机（派发/接收/成功/失败/超时/撤回）。
 *
 * 对端的接收与结果回传走签名协议（见 api-server docs/SITE_FEDERATION.md），
 * 不在前端。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import {
  ApiOutlined,
  CloudSyncOutlined,
  LinkOutlined,
  ReloadOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { message as antdMessage } from 'antd'
import { organizationsApi } from '../api/organizations'
import { federationApi } from '../api/federation'
import type {
  CreateFederationPeerInput,
  FederationDelegation,
  FederationPeer,
  FederationPeerHealth,
  FederationSite,
} from '../api/federation'
import { FieldTips, TermText } from '../components/common'

const { Title, Text } = Typography

const PEER_STATUS_COLOR: Record<string, string> = {
  active: 'green',
  pending: 'orange',
  revoked: 'red',
}

const DELEGATION_STATUS_COLOR: Record<string, string> = {
  dispatched: 'blue',
  accepted: 'cyan',
  succeeded: 'green',
  failed: 'red',
  rejected: 'volcano',
  timeout: 'orange',
  cancelled: 'default',
}

export default function SiteFederation() {
  const [workspaces, setWorkspaces] = useState<Array<{ id: number; name: string }>>([])
  const [workspaceId, setWorkspaceId] = useState<number | undefined>()
  const [site, setSite] = useState<FederationSite | null>(null)
  const [peers, setPeers] = useState<FederationPeer[]>([])
  const [delegations, setDelegations] = useState<FederationDelegation[]>([])
  const [delegationFilter, setDelegationFilter] = useState<{ peerId?: number; status?: string }>({})
  const [delegationCount, setDelegationCount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)

  const [createOpen, setCreateOpen] = useState(false)
  const [createdKey, setCreatedKey] = useState<{ peer: FederationPeer; key: string } | null>(null)
  const [dispatchPeer, setDispatchPeer] = useState<FederationPeer | null>(null)
  const [healthById, setHealthById] = useState<Record<number, FederationPeerHealth>>({})
  const [healthLoadingId, setHealthLoadingId] = useState<number | null>(null)

  const [form] = Form.useForm()
  const [dispatchForm] = Form.useForm()

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const [siteRes, peerRes, delegationRes] = await Promise.all([
        federationApi.getSite(),
        federationApi.listPeers(),
        federationApi.listDelegations({
          limit: 50,
          peer_id: delegationFilter.peerId,
          status: delegationFilter.status,
        }),
      ])
      setSite(siteRes)
      setPeers(peerRes.items || [])
      setDelegations(delegationRes.items || [])
      setDelegationCount(delegationRes.count ?? (delegationRes.items || []).length)
      setHasMore((delegationRes.items || []).length >= 50)
    } catch (error: any) {
      antdMessage.error(error?.message || '加载联邦信息失败')
    } finally {
      setLoading(false)
    }
  }, [delegationFilter.peerId, delegationFilter.status])

  useEffect(() => {
    organizationsApi
      .getOrganizations({ per_page: 50, status: 'active' })
      .then((res) => {
        const items = res.items || []
        setWorkspaces(items.map((o: any) => ({ id: o.id, name: o.name })))
        if (items.length > 0) setWorkspaceId(items[0].id)
      })
      .catch(() => setWorkspaces([]))
    reload()
  }, [reload])

  const activePeers = useMemo(() => peers.filter((p) => p.status === 'active'), [peers])

  const loadOlder = async () => {
    if (!delegations.length || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await federationApi.listDelegations({
        peer_id: delegationFilter.peerId,
        status: delegationFilter.status,
        limit: 50,
        before_id: delegations[delegations.length - 1].id,
      })
      const older = res.items || []
      setDelegations((prev) => [...prev, ...older])
      setHasMore(older.length >= 50)
    } catch (error: any) {
      antdMessage.error(error?.message || '加载更早的委托失败')
    } finally {
      setLoadingMore(false)
    }
  }

  const submitCreate = async () => {
    const values = await form.validateFields()
    try {
      const peer = await federationApi.createPeer({
        ...(values as CreateFederationPeerInput),
        workspace_id: workspaceId ?? 0,
      })
      if (peer.inbound_key) {
        setCreatedKey({ peer, key: peer.inbound_key })
      }
      antdMessage.success('对端已登记')
      setCreateOpen(false)
      form.resetFields()
      reload()
    } catch (error: any) {
      antdMessage.error(error?.message || '登记对端失败')
    }
  }

  const checkHealth = async (peer: FederationPeer) => {
    setHealthLoadingId(peer.id)
    try {
      const health = await federationApi.checkPeerHealth(peer.id)
      setHealthById((prev) => ({ ...prev, [peer.id]: health }))
      if (health.trusted) {
        antdMessage.success(`与 ${peer.peer_name} 双向可达`)
      } else {
        antdMessage.warning(health.hint || '对端当前不可用')
      }
    } catch (error: any) {
      antdMessage.error(error?.message || '连通性检测失败')
    } finally {
      setHealthLoadingId(null)
    }
  }

  const revoke = async (peer: FederationPeer) => {
    try {
      await federationApi.revokePeer(peer.id, workspaceId ?? 0)
      antdMessage.success('已撤销对端互信')
      reload()
    } catch (error: any) {
      antdMessage.error(error?.message || '撤销失败')
    }
  }

  const submitDispatch = async () => {
    if (!dispatchPeer) return
    const values = await dispatchForm.validateFields()
    try {
      await federationApi.dispatchDelegation(dispatchPeer.id, {
        workspace_id: workspaceId ?? 0,
        title: values.title,
        instructions: values.instructions,
        local_task_id: values.local_task_id,
        lease_seconds: values.lease_seconds,
      })
      antdMessage.success('委托已派出')
      setDispatchPeer(null)
      dispatchForm.resetFields()
      reload()
    } catch (error: any) {
      antdMessage.error(error?.message || '派发失败（对端可能不可达）')
    }
  }

  const cancel = async (d: FederationDelegation) => {
    try {
      await federationApi.cancelDelegation(d.delegation_id, workspaceId ?? 0, '页面撤回')
      antdMessage.success('已撤回')
      reload()
    } catch (error: any) {
      antdMessage.error(error?.message || '撤回失败')
    }
  }

  const peerColumns = [
    {
      title: '对端',
      dataIndex: 'peer_name',
      render: (v: string, p: FederationPeer) => (
        <Space direction="vertical" size={0}>
          <Text strong>{v}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{p.peer_url}</Text>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: string) => <Tag color={PEER_STATUS_COLOR[v] || 'default'}>{v}</Tag>,
    },
    {
      title: '凭据',
      key: 'keys',
      width: 140,
      render: (_: any, p: FederationPeer) => (
        <Space size={4}>
          <Tag color={p.has_peer_key ? 'blue' : 'default'}>入站</Tag>
          <Tag color={p.has_remote_key ? 'blue' : 'default'}>出站</Tag>
        </Space>
      ),
    },
    {
      title: '连通性',
      key: 'health',
      width: 130,
      render: (_: any, p: FederationPeer) => {
        const health = healthById[p.id]
        if (!health) return <Text type="secondary">未检测</Text>
        if (health.trusted) return <Tag color="green">双向可达</Tag>
        if (health.reachable) return <Tag color="orange">签名未通过</Tag>
        return <Tag color="red">连不上</Tag>
      },
    },
    {
      title: '最近活动',
      dataIndex: 'last_seen_at',
      width: 180,
      render: (v?: string | null) => v || <Text type="secondary">从未</Text>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 250,
      render: (_: any, p: FederationPeer) => (
        <Space>
          <Tooltip title={healthById[p.id]?.hint || '签名探测对端是否可达'}>
            <Button
              size="small"
              type="link"
              loading={healthLoadingId === p.id}
              onClick={() => checkHealth(p)}
            >
              检测
            </Button>
          </Tooltip>
          <Button
            size="small"
            type="link"
            icon={<SendOutlined />}
            disabled={p.status !== 'active'}
            onClick={() => setDispatchPeer(p)}
          >
            派任务
          </Button>
          <Popconfirm title="撤销后对端的签名请求会被拒绝，确定？" onConfirm={() => revoke(p)}>
            <Button size="small" type="link" danger disabled={p.status === 'revoked'}>
              撤销
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const delegationColumns = [
    { title: '委托', dataIndex: 'delegation_id', render: (v: string) => <Text copyable>{v}</Text> },
    { title: '标题', dataIndex: 'title', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (v: string) => <Tag color={DELEGATION_STATUS_COLOR[v] || 'default'}>{v}</Tag>,
    },
    { title: '对端', dataIndex: 'peer_site_id', ellipsis: true },
    {
      title: '本地任务',
      dataIndex: 'local_task_id',
      width: 110,
      render: (v?: number | null) => (v ? <Tag color="blue">#{v}</Tag> : <Text type="secondary">—</Text>),
    },
    {
      title: '执行进度',
      key: 'progress',
      width: 190,
      render: (_: any, d: FederationDelegation) => {
        const pct = Number(d.progress_percent || 0)
        // 只在「已派出/已接单」期间展示进度；终态用状态标签表达结果
        const active = d.status === 'dispatched' || d.status === 'accepted'
        const missing = (d.outcome as any)?.required_capabilities_missing as string[] | undefined
        if (!active) {
          return missing && missing.length ? (
            <Tag color="volcano" style={{ fontSize: 11 }}>
              {missing.join(', ')}
            </Tag>
          ) : <Text type="secondary">—</Text>
        }
        return (
          <Tooltip
            title={
              d.progress_note
                ? `${d.progress_note}${d.progress_at ? `（${d.progress_at}）` : ''}`
                : '对端尚未回报进度'
            }
          >
            <div style={{ minWidth: 150 }}>
              <Progress
                percent={pct}
                size="small"
                status={pct >= 100 ? 'success' : 'active'}
                strokeColor="var(--mario-blue)"
                style={{ margin: 0 }}
              />
              {(() => {
                const missing = (d.outcome as any)?.required_capabilities_missing as string[] | undefined
                if (!missing || !missing.length) return null
                return (
                  <Tag color="volcano" style={{ marginTop: 4, fontSize: 11 }}>
                    对端缺能力: {missing.join(', ')}
                  </Tag>
                )
              })()}
              {d.progress_note && (
                <div
                  title={d.progress_note}
                  style={{
                    fontSize: 11,
                    opacity: 0.7,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: 170,
                  }}
                >
                  {d.progress_note}
                </div>
              )}
            </div>
          </Tooltip>
        )
      },
    },
    { title: '派出', dataIndex: 'dispatched_at', width: 170 },
    {
      title: '操作',
      key: 'actions',
      width: 90,
      render: (_: any, d: FederationDelegation) => {
        const terminal = ['succeeded', 'failed', 'rejected', 'timeout', 'cancelled'].includes(d.status)
        return (
          <Popconfirm
            title="撤回这份委托？"
            onConfirm={() => cancel(d)}
            disabled={terminal}
          >
            <Button size="small" type="link" danger disabled={terminal}>撤回</Button>
          </Popconfirm>
        )
      },
    },
  ]

  return (
    <div style={{ padding: 24, width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      <Space align="center" style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Space align="center">
          <CloudSyncOutlined style={{ fontSize: 22 }} />
          <Title level={3} style={{ margin: 0 }}>站点联邦</Title>
        </Space>
        <Space>
          <Select
            style={{ minWidth: 200 }}
            placeholder="工作区"
            value={workspaceId}
            onChange={setWorkspaceId}
            options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
          />
          <Button icon={<ReloadOutlined />} onClick={reload}>刷新</Button>
        </Space>
      </Space>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="跨机器 / 跨云协作"
        description={<TermText text="配对后可以把任务委托给另一个平台实例执行，对方 Agent 跑完会把结果签名回传，并写回你指定的本地任务。所有跨站请求都用 HMAC 签名，站点密钥不随请求传输。" only={['agent']} />}
      />

      <Spin spinning={loading}>
        <Card title={<Space><ApiOutlined />本实例身份</Space>} size="small" style={{ marginBottom: 16 }}>
          {site ? (
            <Descriptions column={2} size="small">
              <Descriptions.Item label="站点 ID">
                <Text copyable>{site.site_id}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="名称">{site.site_name || '—'}</Descriptions.Item>
              <Descriptions.Item label="对外地址">
                {site.site_url ? (
                  <Text copyable>{site.site_url}</Text>
                ) : (
                  <Text type="warning">未配置（对端将无法回调；设置 FEDERATION_SITE_URL）</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="协议版本">
                <Tag color="blue">v{site.federation_version || '1'}</Tag>
              </Descriptions.Item>
            </Descriptions>
          ) : (
            <Empty description="站点身份未初始化" />
          )}
        </Card>

        <Card
          title={<Space><LinkOutlined />对端实例</Space>}
          size="small"
          extra={<Button type="primary" onClick={() => setCreateOpen(true)}>登记对端</Button>}
          style={{ marginBottom: 16 }}
        >
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            locale={{ emptyText: '还没有配对的对端' }}
            dataSource={peers}
            columns={peerColumns}
          />
          <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
            配对中（pending）的对端需要它在你这里调用 handshake 私钥握手，或在登记时直接填入它给你的密钥。
          </Text>
        </Card>

        <Card
          title={<Space><SendOutlined />委托账本<Text type="secondary" style={{ fontSize: 12 }}>{delegationCount}</Text></Space>}
          size="small"
          extra={
            <Space size={8} wrap>
              <Select
                size="small"
                allowClear
                placeholder="按对端"
                style={{ width: 150 }}
                value={delegationFilter.peerId}
                onChange={(v) => setDelegationFilter((f) => ({ ...f, peerId: v }))}
                options={peers.map((p) => ({ value: p.id, label: p.peer_name }))}
              />
              <Select
                size="small"
                allowClear
                placeholder="按状态"
                style={{ width: 130 }}
                value={delegationFilter.status}
                onChange={(v) => setDelegationFilter((f) => ({ ...f, status: v }))}
                options={[
                  { value: 'dispatched', label: '已派出' },
                  { value: 'accepted', label: '对端已接单' },
                  { value: 'succeeded', label: '成功' },
                  { value: 'failed', label: '失败' },
                  { value: 'rejected', label: '被拒' },
                  { value: 'timeout', label: '超时' },
                  { value: 'cancelled', label: '已撤回' },
                ]}
              />
            </Space>
          }
        >
          <Table
            rowKey="delegation_id"
            size="small"
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: '还没有跨站委托' }}
            dataSource={delegations}
            columns={delegationColumns}
          />
          {hasMore && (
            <Button
              type="link"
              size="small"
              loading={loadingMore}
              onClick={loadOlder}
              style={{ paddingLeft: 0 }}
            >
              加载更早的委托
            </Button>
          )}
        </Card>
      </Spin>

      <Modal
        title="登记对端实例"
        open={createOpen}
        onOk={submitCreate}
        onCancel={() => { setCreateOpen(false); form.resetFields() }}
        okText="登记"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="peer_name" label="名称" rules={[{ required: true, message: '给对端起个名字' }]}>
            <Input placeholder="例如：合作方机房 / 我的云端实例" />
          </Form.Item>
          <Form.Item
            name="peer_url"
            label="对端地址"
            rules={[{ required: true, message: '填写对端的对外基址' }]}
            extra="不含 /todo-for-ai/api/v1 后缀，例如 https://b.example.com"
          >
            <Input placeholder="https://b.example.com" />
          </Form.Item>
          <Form.Item
            name="remote_inbound_key"
            label={<FieldTips label="对端给我的密钥（可选）" term="orgFederation" />}
            extra="填了立即激活；不填则等待对端 handshake。"
          >
            <Input placeholder="fsite_…" />
          </Form.Item>
          <Form.Item name="capabilities" label="对端能力（可选）">
            <Select mode="tags" placeholder="research, coding, gpu_build" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={<FieldTips label="把委托密钥交给对端（只显示这一次）" term="orgFederation" />}
        open={!!createdKey}
        onCancel={() => setCreatedKey(null)}
        footer={<Button type="primary" onClick={() => setCreatedKey(null)}>我已保存</Button>}
      >
        {createdKey && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Alert
              type="warning"
              showIcon
              message="请立即把这把密钥配置到对端，关闭后无法再次查看"
            />
            <Descriptions column={1} size="small">
              <Descriptions.Item label="对端">
                {createdKey.peer.peer_name}（{createdKey.peer.peer_url}）
              </Descriptions.Item>
              <Descriptions.Item label="对端 ID">
                <Text copyable code>{createdKey.peer.peer_site_id || '握手后由对端自报'}</Text>
              </Descriptions.Item>
            </Descriptions>
            <Input.TextArea
              value={createdKey.key}
              readOnly
              autoSize
              style={{ fontFamily: 'monospace' }}
            />
            <Text type="secondary">
              对端在它自己的实例里把它填为「remote_inbound_key」即可完成互认。
            </Text>
          </Space>
        )}
      </Modal>

      <Modal
        title={dispatchPeer ? `委托任务给 ${dispatchPeer.peer_name}` : '委托任务'}
        open={!!dispatchPeer}
        onOk={submitDispatch}
        onCancel={() => { setDispatchPeer(null); dispatchForm.resetFields() }}
        okText="派出"
        destroyOnHidden
        width={640}
      >
        <Form form={dispatchForm} layout="vertical">
          <Form.Item name="title" label="任务标题" rules={[{ required: true, message: '给对端一个清楚的标题' }]}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="instructions" label="任务说明">
            <Input.TextArea rows={5} placeholder="对端的 Agent 会读到这段说明" />
          </Form.Item>
          <Space style={{ width: '100%' }}>
            <Form.Item name="local_task_id" label="回填到我的任务 ID" style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} placeholder="可选" />
            </Form.Item>
            <Form.Item name="lease_seconds" label="执行窗口（秒）" style={{ flex: 1 }}>
              <InputNumber min={60} max={86400} defaultValue={3600} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Text type="secondary">
            需要对方能从这里访问到它的站点地址；超时后账本会标为 timeout。
          </Text>
        </Form>
      </Modal>
    </div>
  )
}
