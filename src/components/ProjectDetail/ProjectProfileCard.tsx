import React from 'react'
import { Card, Col, Row, Space, Tag, Typography } from 'antd'
import { MarkdownEditor } from '../MarkdownEditor'
import { usePageTranslation } from '../../i18n/hooks/useTranslation'
import type { Project } from '../../api/projects'

interface ProjectProfileCardProps {
  project: Project
}

const { Text } = Typography

export const ProjectProfileCard: React.FC<ProjectProfileCardProps> = ({ project }) => {
  const { tp } = usePageTranslation('projectDetail')
  const techStack = project.tech_stack || []
  const tags = project.tags || []
  const feishuLinked = !!project.feishu_group_linked
  const claudeMd = project.claude_md || ''
  const ownerName =
    project.owner?.full_name ||
    project.owner?.nickname ||
    project.owner?.username ||
    (project.owner_id != null ? `#${project.owner_id}` : '')
  const memberCount = project.member_count ?? (project.owner_id != null ? 1 : 0)

  return (
    <Card title={tp('overview.projectProfile.title')}>
      <Row gutter={[24, 16]}>
        <Col xs={24} md={10}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>
            {tp('overview.projectProfile.tags')}
          </div>
          {tags.length > 0 ? (
            <Space size={[6, 6]} wrap>
              {tags.map((item) => (
                <Tag key={item} color="cyan" style={{ marginInlineEnd: 0 }}>{item}</Tag>
              ))}
            </Space>
          ) : (
            <Text type="secondary">{tp('overview.projectProfile.notConfigured')}</Text>
          )}
        </Col>
        <Col xs={24} md={14}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>
            {tp('overview.projectProfile.collaboration')}
          </div>
          <Space size={[12, 6]} wrap>
            <span>
              <Text type="secondary">{tp('overview.projectProfile.owner')}：</Text>
              {ownerName ? ownerName : <Text type="secondary">{tp('overview.projectProfile.notConfigured')}</Text>}
            </span>
            <span>
              <Text type="secondary">{tp('overview.projectProfile.memberCount')}：</Text>
              {memberCount}
            </span>
          </Space>
        </Col>
      </Row>
      <Row gutter={[24, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={10}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>
            {tp('overview.projectProfile.techStack')}
          </div>
          {techStack.length > 0 ? (
            <Space size={[6, 6]} wrap>
              {techStack.map((item) => (
                <Tag key={item} color="blue" style={{ marginInlineEnd: 0 }}>{item}</Tag>
              ))}
            </Space>
          ) : (
            <Text type="secondary">{tp('overview.projectProfile.notConfigured')}</Text>
          )}
        </Col>
        <Col xs={24} md={14}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>
            {tp('overview.projectProfile.feishuGroup')}
          </div>
          <Space size={[8, 6]} wrap>
            <Tag color={feishuLinked ? 'green' : 'default'} style={{ marginInlineEnd: 0 }}>
              {feishuLinked
                ? tp('overview.projectProfile.feishuLinked')
                : tp('overview.projectProfile.feishuUnlinked')}
            </Tag>
            {project.feishu_group_name && (
              <span>
                <Text type="secondary">{tp('overview.projectProfile.feishuGroupName')}：</Text>
                {project.feishu_group_name}
              </span>
            )}
            {project.feishu_chat_id && (
              <span>
                <Text type="secondary">{tp('overview.projectProfile.feishuChatId')}：</Text>
                <Text code>{project.feishu_chat_id}</Text>
              </span>
            )}
          </Space>
        </Col>
      </Row>
      <div style={{ marginTop: 20 }}>
        <div style={{ marginBottom: 8, fontWeight: 500 }}>
          {tp('overview.projectProfile.claudeMd')}
        </div>
        {claudeMd ? (
          <MarkdownEditor
            value={claudeMd}
            readOnly={true}
            hideToolbar={true}
            height={320}
            preview="preview"
          />
        ) : (
          <Text type="secondary">{tp('overview.projectProfile.notConfigured')}</Text>
        )}
      </div>
    </Card>
  )
}
