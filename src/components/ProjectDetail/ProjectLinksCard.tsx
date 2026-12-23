import React from 'react'
import { Card, Divider, Space, Tag, Typography } from 'antd'
import { GithubOutlined, LinkOutlined } from '@ant-design/icons'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import type { Project, ProjectUrlEnvironment } from '../../api/projects'

interface ProjectLinksCardProps {
  project: Project
}

const ENVIRONMENT_ORDER: ProjectUrlEnvironment[] = [
  'local', 'dev', 'test', 'pre', 'prod', 'other',
]

interface DisplayUrlItem {
  key: string
  environment: ProjectUrlEnvironment
  label?: string
  url: string
  description?: string
  is_primary?: boolean
  sort_order?: number
}

const { Text } = Typography

const buildDisplayUrls = (project: Project): DisplayUrlItem[] => {
  if (project.urls && project.urls.length > 0) {
    return project.urls
      .filter((item) => !!item?.url)
      .map((item, index) => ({
        key: `${item.environment || 'other'}-${item.id ?? index}-${item.url}`,
        environment: (ENVIRONMENT_ORDER.includes(item.environment) ? item.environment : 'other') as ProjectUrlEnvironment,
        label: item.label,
        url: item.url,
        description: item.description,
        is_primary: item.is_primary,
        sort_order: item.sort_order ?? index,
      }))
  }

  // 兼容旧数据：只有 local_url / production_url 字段
  const legacy: DisplayUrlItem[] = []
  if (project.local_url) {
    legacy.push({
      key: `local-legacy-${project.local_url}`,
      environment: 'local',
      url: project.local_url,
      is_primary: true,
      sort_order: 0,
    })
  }
  if (project.production_url) {
    legacy.push({
      key: `prod-legacy-${project.production_url}`,
      environment: 'prod',
      url: project.production_url,
      is_primary: true,
      sort_order: 1,
    })
  }
  return legacy
}

export const ProjectLinksCard: React.FC<ProjectLinksCardProps> = ({ project }) => {
  const { tp } = usePageTranslation('projectDetail')
  const displayUrls = buildDisplayUrls(project)

  const grouped = ENVIRONMENT_ORDER
    .map((environment) => ({
      environment,
      items: displayUrls
        .filter((item) => item.environment === environment)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    }))
    .filter((group) => group.items.length > 0)

  return (
    <Card title={tp('overview.projectLinks.title')}>
      <div style={{ marginBottom: 12 }}>
        <Space size={8} align="center" wrap>
          <GithubOutlined />
          <strong>{tp('overview.projectLinks.githubRepo')}：</strong>
          {project.github_url ? (
            <a
              href={project.github_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ wordBreak: 'break-all' }}
            >
              {project.github_url}
            </a>
          ) : (
            <Text type="secondary">{tp('overview.projectLinks.notSet')}</Text>
          )}
        </Space>
      </div>

      <div style={{ marginBottom: 12 }}>
        <Space size={8} align="center" wrap>
          <strong>{tp('overview.projectLinks.defaultBranch')}：</strong>
          <Text code>{project.default_branch || 'main'}</Text>
        </Space>
      </div>

      <Divider style={{ margin: '12px 0' }} />

      {grouped.length === 0 ? (
        <Text type="secondary">{tp('overview.projectLinks.noEnvUrls')}</Text>
      ) : (
        grouped.map((group) => (
          <div
            key={group.environment}
            data-testid={`env-group-${group.environment}`}
            style={{ marginBottom: 14 }}
          >
            <div style={{ fontWeight: 500, marginBottom: 6 }}>
              {tp(`overview.projectLinks.environment.${group.environment}`)}
            </div>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {group.items.map((item) => (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '4px 10px',
                  }}
                >
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, wordBreak: 'break-all' }}
                  >
                    <LinkOutlined />
                    {item.label || item.url}
                  </a>
                  {item.is_primary && (
                    <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                      {tp('overview.projectLinks.primary')}
                    </Tag>
                  )}
                  {item.label && (
                    <Text type="secondary" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                      {item.url}
                    </Text>
                  )}
                  {item.description && (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {item.description}
                    </Text>
                  )}
                </div>
              ))}
            </Space>
          </div>
        ))
      )}
    </Card>
  )
}
