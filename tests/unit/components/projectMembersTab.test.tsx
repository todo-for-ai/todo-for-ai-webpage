import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { MemoryRouter } from 'react-router-dom'

const mockGetProjectMembers = vi.fn()
const mockInviteProjectMember = vi.fn()
const mockUpdateProjectMember = vi.fn()
const mockRemoveProjectMember = vi.fn()
const mockGetAgents = vi.fn()

vi.mock('../../../src/api/projects', async () => {
  const actual = await vi.importActual<typeof import('../../../src/api/projects')>('../../../src/api/projects')
  return {
    ...actual,
    projectsApi: {
      getProjectMembers: (...args: unknown[]) => mockGetProjectMembers(...args),
      inviteProjectMember: (...args: unknown[]) => mockInviteProjectMember(...args),
      updateProjectMember: (...args: unknown[]) => mockUpdateProjectMember(...args),
      removeProjectMember: (...args: unknown[]) => mockRemoveProjectMember(...args),
    },
  }
})

vi.mock('../../../src/api/agents/agents', () => ({
  agentsApi: {
    getAgents: (...args: unknown[]) => mockGetAgents(...args),
  },
}))

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tp: (key: string) => key,
  }),
}))

import { ProjectMembersTab } from '../../../src/components/ProjectDetail/ProjectMembersTab'

const members = [
  {
    id: 1,
    project_id: 1,
    user_id: 10,
    role: 'owner',
    status: 'active',
    created_at: '',
    updated_at: '',
    user: { id: 10, username: 'owner-user' },
  },
  {
    id: 2,
    project_id: 1,
    user_id: 11,
    role: 'admin',
    status: 'active',
    created_at: '',
    updated_at: '',
    user: { id: 11, username: 'admin-user' },
  },
  {
    id: 3,
    project_id: 1,
    user_id: 12,
    role: 'member',
    status: 'active',
    created_at: '',
    updated_at: '',
    user: { id: 12, username: 'member-user' },
  },
]

const renderTab = (role: 'owner' | 'admin' | 'maintainer' | 'member' | 'viewer' | null) =>
  render(
    <MemoryRouter>
      <ProjectMembersTab projectId={1} workspaceId={null} currentUserRole={role} />
    </MemoryRouter>,
  )

describe('ProjectMembersTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetProjectMembers.mockResolvedValue({ items: members, project_id: 1, member_count: 3 })
    mockInviteProjectMember.mockResolvedValue({})
    mockUpdateProjectMember.mockResolvedValue({})
    mockRemoveProjectMember.mockResolvedValue({})
    mockGetAgents.mockResolvedValue({ items: [] })
  })

  it('展示所有成员（含 owner/admin）并翻译角色与状态', async () => {
    renderTab('owner')
    await waitFor(() => expect(screen.getByText('owner-user')).toBeInTheDocument())
    expect(screen.getByText('members.roles.owner')).toBeInTheDocument()
    expect(screen.getByText('members.roles.admin')).toBeInTheDocument()
    expect(screen.getAllByText('members.status.active')).toHaveLength(3)
  })

  it('admin 只能编辑低于自身等级的成员，不能编辑 owner 或同级 admin', async () => {
    renderTab('admin')
    await waitFor(() => expect(screen.getByText('member-user')).toBeInTheDocument())

    // 只有 member 行出现角色下拉框和移除按钮
    const selects = screen.getAllByRole('combobox')
    // 顶部邀请角色下拉 + member 行角色下拉
    expect(selects).toHaveLength(2)
    expect(screen.getAllByText('members.actions.remove')).toHaveLength(1)
  })

  it('maintainer 可邀请成员但角色选项不包含 admin', async () => {
    renderTab('maintainer')
    await waitFor(() => expect(screen.getByText('member-user')).toBeInTheDocument())
    // 邀请下拉 + member 行角色下拉
    const selects = screen.getAllByRole('combobox')
    expect(selects).toHaveLength(2)
    fireEvent.mouseDown(selects[0])
    await waitFor(() => {
      expect(screen.getAllByText('members.roles.member').length).toBeGreaterThan(0)
      expect(screen.getAllByText('members.roles.viewer').length).toBeGreaterThan(0)
    })
    // 表格中 admin 行的角色以 Tag 显示；邀请下拉中不应出现 admin 选项
    expect(screen.getAllByText('members.roles.admin')).toHaveLength(1)
  })

  it('普通成员不展示邀请与管理操作', async () => {
    renderTab('member')
    await waitFor(() => expect(screen.getByText('member-user')).toBeInTheDocument())
    expect(screen.queryByText('members.actions.invite')).not.toBeInTheDocument()
    expect(screen.queryByText('members.actions.remove')).not.toBeInTheDocument()
    expect(screen.queryAllByRole('combobox')).toHaveLength(0)
  })
})
