import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tp: (key: string) => key,
  }),
}))

vi.mock('../../../src/components/MarkdownEditor', () => ({
  MarkdownEditor: ({ value }: { value?: string }) => (
    <div data-testid="markdown-editor">{value}</div>
  ),
}))

import { ProjectLinksCard } from '../../../src/components/ProjectDetail/ProjectLinksCard'
import { ProjectProfileCard } from '../../../src/components/ProjectDetail/ProjectProfileCard'
import type { Project } from '../../../src/api/projects'

const baseProject = {
  id: 1,
  name: '测试项目',
  description: '',
  color: '#00b96b',
  status: 'active',
  created_by: 'tester',
  created_at: '2026-12-20T00:00:00Z',
  updated_at: '2026-12-20T00:00:00Z',
} as Project

describe('ProjectLinksCard', () => {
  it('同一环境支持展示多个 URL 并标记主入口', () => {
    render(
      <ProjectLinksCard
        project={{
          ...baseProject,
          github_url: 'https://github.com/example/demo',
          default_branch: 'develop',
          urls: [
            {
              id: 1,
              project_id: 1,
              environment: 'test',
              label: '测试环境主入口',
              url: 'https://test-a.example.com',
              is_primary: true,
              sort_order: 0,
            },
            {
              id: 2,
              project_id: 1,
              environment: 'test',
              label: '测试环境备用入口',
              url: 'https://test-b.example.com',
              description: '灰度验证',
              is_primary: false,
              sort_order: 1,
            },
            {
              id: 3,
              project_id: 1,
              environment: 'pre',
              label: '',
              url: 'https://pre.example.com',
              is_primary: true,
              sort_order: 0,
            },
          ],
        }}
      />,
    )

    expect(screen.getByText('测试环境主入口')).toBeInTheDocument()
    expect(screen.getByText('测试环境备用入口')).toBeInTheDocument()
    expect(screen.getByText('灰度验证')).toBeInTheDocument()
    expect(screen.getByText('https://test-a.example.com')).toBeInTheDocument()
    expect(screen.getAllByText('overview.projectLinks.primary')).toHaveLength(2)
    expect(screen.getByText('overview.projectLinks.environment.test')).toBeInTheDocument()
    expect(screen.getByText('overview.projectLinks.environment.pre')).toBeInTheDocument()
    const githubLink = screen.getByText('https://github.com/example/demo').closest('a')
    expect(githubLink).toHaveAttribute('href', 'https://github.com/example/demo')
    expect(screen.getByText(/overview\.projectLinks\.defaultBranch/)).toBeInTheDocument()
    expect(screen.getByText('develop')).toBeInTheDocument()
  })

  it('无 urls 时兼容旧的 local_url 和 production_url', () => {
    render(
      <ProjectLinksCard
        project={{
          ...baseProject,
          local_url: 'http://127.0.0.1:50111',
          production_url: 'https://prod.example.com',
        }}
      />,
    )

    expect(screen.getByText('http://127.0.0.1:50111')).toBeInTheDocument()
    expect(screen.getByText('https://prod.example.com')).toBeInTheDocument()
    expect(screen.getByText('overview.projectLinks.environment.local')).toBeInTheDocument()
    expect(screen.getByText('overview.projectLinks.environment.prod')).toBeInTheDocument()
  })

  it('未配置环境 URL 时显示空提示', () => {
    render(<ProjectLinksCard project={baseProject} />)
    expect(screen.getByText('overview.projectLinks.noEnvUrls')).toBeInTheDocument()
  })
})

describe('ProjectProfileCard', () => {
  it('展示技术栈、飞书群关联与 CLAUDE.md 配置', () => {
    render(
      <ProjectProfileCard
        project={{
          ...baseProject,
          tech_stack: ['Python', 'React'],
          tags: ['核心项目', '2026-Q1'],
          owner_id: 7,
          owner: { id: 7, username: 'alice' },
          member_count: 4,
          feishu_group_linked: true,
          feishu_group_name: '项目协作群',
          feishu_chat_id: 'oc_123456',
          claude_md: '# 项目规范\n请先跑测试',
        }}
      />,
    )

    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('核心项目')).toBeInTheDocument()
    expect(screen.getByText('2026-Q1')).toBeInTheDocument()
    expect(screen.getByText('overview.projectProfile.collaboration')).toBeInTheDocument()
    expect(screen.getByText('alice')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('overview.projectProfile.feishuLinked')).toBeInTheDocument()
    expect(screen.getByText('项目协作群')).toBeInTheDocument()
    expect(screen.getByText('oc_123456')).toBeInTheDocument()
    expect(screen.getByTestId('markdown-editor')).toHaveTextContent('# 项目规范')
  })

  it('未配置时展示占位文案', () => {
    render(<ProjectProfileCard project={baseProject} />)
    expect(screen.getByText('overview.projectProfile.feishuUnlinked')).toBeInTheDocument()
    expect(screen.getAllByText('overview.projectProfile.notConfigured')).toHaveLength(4)
  })
})
