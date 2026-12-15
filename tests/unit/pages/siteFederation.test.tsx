/**
 * 站点联邦页面渲染冒烟：
 * - 站点身份/对端/委托账本三块骨架存在；
 * - 站点地址缺失时给出配置提示（否则对端无法回调）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import SiteFederation from '../../../src/pages/SiteFederation'
import { federationApi } from '../../../src/api/federation'
import { organizationsApi } from '../../../src/api/organizations'

vi.mock('../../../src/api/federation', () => ({
  federationApi: {
    getSite: vi.fn(),
    listPeers: vi.fn(),
    listDelegations: vi.fn(),
    createPeer: vi.fn(),
    revokePeer: vi.fn(),
    dispatchDelegation: vi.fn(),
    cancelDelegation: vi.fn(),
    sweep: vi.fn(),
    checkPeerHealth: vi.fn(),
  },
}))

vi.mock('../../../src/api/organizations', () => ({
  organizationsApi: { getOrganizations: vi.fn() },
}))

const baseSite = {
  site_id: 'site_a', site_name: 'Site A', site_url: 'https://a.local',
  federation_version: '1', has_site_key: true,
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(organizationsApi.getOrganizations as any).mockResolvedValue({
    items: [{ id: 1, name: 'Org' }], pagination: {},
  })
  ;(federationApi.getSite as any).mockResolvedValue(baseSite)
  ;(federationApi.listPeers as any).mockResolvedValue({
    items: [{ id: 7, peer_name: 'Site B', peer_url: 'https://b.local', status: 'active',
              has_peer_key: true, has_remote_key: true, capabilities: [] }],
    count: 1, active: 1,
  })
  ;(federationApi.listDelegations as any).mockResolvedValue({
    items: [{ id: 1, delegation_id: 'fed_1', peer_id: 7, peer_site_id: 'site_b',
              title: '调研', status: 'succeeded' }], count: 1,
  })
})

describe('SiteFederation page', () => {
  it('renders identity, peers and delegations', async () => {
    render(<SiteFederation />)
    expect(screen.getByText('站点联邦')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('site_a')).toBeTruthy())
    expect(screen.getByText('Site B')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('fed_1')).toBeTruthy())
    expect(screen.getAllByText('succeeded').length).toBeGreaterThan(0)
    // 委托行展示执行进度列（终态行显示占位，不渲染进度条）
    expect(screen.getByText('执行进度')).toBeTruthy()
  })

  it('warns when site_url is empty', async () => {
    ;(federationApi.getSite as any).mockResolvedValue({ ...baseSite, site_url: null })
    render(<SiteFederation />)
    await waitFor(() => expect(screen.getByText(/对端将无法回调/)).toBeTruthy())
  })

  it('shows a progress bar and note for an accepted delegation', async () => {
    ;(federationApi.listDelegations as any).mockResolvedValue({
      items: [{ id: 2, delegation_id: 'fed_run', peer_id: 7, peer_site_id: 'site_b',
                title: '跑着的委托', status: 'accepted',
                progress_percent: 42, progress_note: '正在检索资料' }],
      count: 1,
    })
    render(<SiteFederation />)
    await waitFor(() => expect(screen.getByText('fed_run')).toBeTruthy())
    // 进度说明可见（jsdom 下 antd Progress 的样式探测不可靠，不断言其内部实现）
    expect(screen.getByText('正在检索资料')).toBeTruthy()
  })

  it('checks peer connectivity and shows the verdict', async () => {
    const api = (await import('../../../src/api/federation')).federationApi as any
    api.checkPeerHealth.mockResolvedValue({
      peer_id: 7, peer_url: 'https://b.local', reachable: true, trusted: true,
      remote_site_id: 'site_b', hint: '双向可达，可以派发任务',
    })
    render(<SiteFederation />)
    await waitFor(() => expect(screen.getByText('Site B')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /检测/ }))
    await waitFor(() => expect(screen.getByText('双向可达')).toBeTruthy())
    expect(api.checkPeerHealth).toHaveBeenCalledWith(7)
  })

  it('flags a peer capability gap on the delegation row', async () => {
    ;(federationApi.listDelegations as any).mockResolvedValue({
      items: [{ id: 3, delegation_id: 'fed_gap', peer_id: 7, peer_site_id: 'site_b',
                title: '需要 GPU', status: 'accepted', progress_percent: 0,
                outcome: { required_capabilities_missing: ['gpu_training'] } }],
      count: 1,
    })
    render(<SiteFederation />)
    await waitFor(() => expect(screen.getByText('fed_gap')).toBeTruthy())
    expect(screen.getByText(/对端缺能力: gpu_training/)).toBeTruthy()
  })
})
