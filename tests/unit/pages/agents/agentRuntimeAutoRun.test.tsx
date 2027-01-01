/**
 * Agent 运行时配置 · 自动干活开关（T4）
 *
 * 覆盖三件事：
 *  - 详情页 Runtime Tab 能读到 runner-config 的 auto_run_enabled，并把它渲染成开关；
 *  - 编辑后保存会真的走 runner-config 的 PATCH（auto_run_enabled 随请求体发出去）；
 *  - 开关旁能看到生效范围：所属组织名 + 授权项目清单（全网/空范围/项目 ID 兜底）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const { runnerConfig, getRunnerConfig, updateRunnerConfig, getOrganization, message } = vi.hoisted(() => ({
  runnerConfig: {
    execution_mode: 'external_pull',
    runner_enabled: true,
    auto_run_enabled: false,
    auto_run_scope: {
      workspace_id: 77,
      project_ids: [] as number[],
      all_projects: true,
    },
    sandbox_profile: 'standard',
    sandbox_policy: { network_mode: 'whitelist', allowed_domains: [] },
    runner_config_version: 3,
  },
  getRunnerConfig: vi.fn(),
  updateRunnerConfig: vi.fn(async () => ({})),
  getOrganization: vi.fn(async () => ({ id: 77, name: '星舰工作室' })),
  message: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}))

vi.mock('../../../../src/api/agents', () => ({
  agentAutomationApi: {
    getRunnerConfig,
    updateRunnerConfig,
    listTriggers: vi.fn(),
    listRuns: vi.fn(),
  },
}))

vi.mock('../../../../src/api/organizations', () => ({
  organizationsApi: { getOrganization },
}))

// 与真实 usePageTranslation 一致：tp 必须是稳定引用，
// 否则组件里的 useCallback 依赖 tp 会每次渲染都换掉，effect 反复触发。
const mockTp = (_key: string, opts?: { defaultValue?: string; [k: string]: unknown }) => {
  const tpl = opts?.defaultValue ?? _key
  return String(tpl).replace(/\{(\w+)\}/g, (_m, name: string) => String(opts?.[name] ?? `{${name}}`))
}
const mockTc = (key: string) => key

vi.mock('../../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({ tp: mockTp, tc: mockTc }),
}))

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>()
  return { ...actual, message }
})

import { AgentRuntimeTab } from '../../../../src/pages/agents/components/detailTabs/AgentRuntimeTab'

const agent = {
  id: 12,
  owner_id: 1,
  name: 'builder',
  kind: 'assistant',
  status: 'active',
  capabilities: [],
  config: {},
  created_at: '2027-01-01T00:00:00Z',
  updated_at: '2027-01-01T00:00:00Z',
  execution_mode: 'external_pull',
  runner_enabled: true,
  sandbox_profile: 'standard',
  workspace_id: 77,
} as unknown as Parameters<typeof AgentRuntimeTab>[0]['agent']

function renderTab() {
  return render(<AgentRuntimeTab workspaceId={77} agent={agent} active />)
}

beforeEach(() => {
  vi.clearAllMocks()
  getRunnerConfig.mockResolvedValue({ ...runnerConfig })
  getOrganization.mockResolvedValue({ id: 77, name: '星舰工作室' })
  updateRunnerConfig.mockResolvedValue({})
})

describe('Agent 运行时配置 · 自动干活开关', () => {
  it('展示开关状态：后端 auto_run_enabled=false 时渲染为已关闭', async () => {
    renderTab()

    await waitFor(() => expect(getRunnerConfig).toHaveBeenCalledWith(77, 12))
    expect(await screen.findByText('Off - wait for manual assignment')).toBeTruthy()
  })

  it('切换开关后保存会走 runner-config PATCH 且带上 auto_run_enabled', async () => {
    getRunnerConfig.mockResolvedValue({ ...runnerConfig, auto_run_enabled: true })
    renderTab()

    await waitFor(() => expect(screen.getByText('On - auto-claim new tasks in scope')).toBeTruthy())

    // 进入编辑 → 关掉自动干活开关 → 保存
    fireEvent.click(screen.getByRole('button', { name: /Edit/ }))
    const switches = await screen.findAllByRole('switch')
    fireEvent.click(switches[switches.length - 1])
    fireEvent.click(screen.getByRole('button', { name: /Save/ }))

    await waitFor(() => expect(updateRunnerConfig).toHaveBeenCalledTimes(1))
    const [workspaceId, agentId, payload] = updateRunnerConfig.mock.calls[0]
    expect(workspaceId).toBe(77)
    expect(agentId).toBe(12)
    // 从「on」点成「off」，保存必须真的把改动发给后端
    expect(payload).toMatchObject({ auto_run_enabled: false, runner_enabled: true })

    // 保存后只静默刷新一次，不应把整个 Tab 打回 loading（不会重复请求组织）
    expect(getRunnerConfig).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Loading runtime configuration...')).toBeNull()
    expect(getOrganization).toHaveBeenCalledTimes(1)
    expect(message.success).toHaveBeenCalledTimes(1)
  })

  it('生效范围展示组织名，all_projects=true 时显示“全部项目”', async () => {
    renderTab()

    expect(await screen.findByText('星舰工作室')).toBeTruthy()
    expect(screen.getByText('All projects')).toBeTruthy()
  })

  it('限定项目时逐个列出项目名，缺名回退项目 ID', async () => {
    getRunnerConfig.mockResolvedValue({
      ...runnerConfig,
      auto_run_enabled: true,
      auto_run_scope: {
        workspace_id: 77,
        project_ids: [5, 9],
        all_projects: false,
        projects: [{ id: 5, name: '支付网关' }, { id: 9, name: null }],
      },
    })
    renderTab()

    expect(await screen.findByText('支付网关')).toBeTruthy()
    expect(screen.getByText('Project #9')).toBeTruthy()
    expect(screen.queryByText('All projects')).toBeNull()
  })

  it('授权项目为空（范围为空）时给出明确空态，组织接口失败回退组织 ID', async () => {
    getOrganization.mockRejectedValueOnce(new Error('network down'))
    getRunnerConfig.mockResolvedValue({
      ...runnerConfig,
      auto_run_scope: { workspace_id: 77, project_ids: [], all_projects: false, projects: [] },
    })
    renderTab()

    expect(await screen.findByText('(no allowed project — scope is empty)')).toBeTruthy()
    expect(screen.getByText('Organization #77')).toBeTruthy()
  })
})
