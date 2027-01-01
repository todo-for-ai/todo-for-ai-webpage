import {
  FolderOpenOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import type { ReactNode } from 'react'
import type { Organization } from '../../../api/organizations'
import { ColumnTips, Tips } from '../../../components/common'

export const roleColorMap: Record<string, string> = {
  owner: 'green',
  admin: 'cyan',
  member: 'default',
  viewer: 'default',
}

export const statusColorMap: Record<string, string> = {
  active: 'green',
  archived: 'orange',
}

export interface OrganizationStatItem {
  key: string
  icon: ReactNode
  label: ReactNode
  value: number
  tint: string
}

export function translateRoleLabel(
  tp: (key: string, options?: Record<string, unknown>) => string,
  roleKey: string
) {
  const normalizedRoleKey = String(roleKey || '').trim().toLowerCase()
  if (!normalizedRoleKey) {
    return '-'
  }

  const translated = tp(`roleLabels.${normalizedRoleKey}`)
  return translated === `roleLabels.${normalizedRoleKey}` ? normalizedRoleKey : translated
}

export function translateStatusLabel(
  tp: (key: string, options?: Record<string, unknown>) => string,
  status: string
) {
  const translated = tp(`detail.status.${status}`)
  return translated === `detail.status.${status}` ? status : translated
}

export function getRoleKeys(org: Organization) {
  const source = org.current_user_roles?.length
    ? org.current_user_roles
    : org.current_user_role
      ? [org.current_user_role]
      : []

  return Array.from(
    new Set(
      source
        .map((role) => String(role || '').trim().toLowerCase())
        .filter(Boolean)
    )
  )
}

export function getOrganizationStatItems(
  tp: (key: string, options?: Record<string, unknown>) => string,
  org: Organization
): OrganizationStatItem[] {
  return [
    {
      key: 'members',
      icon: <TeamOutlined style={{ color: 'var(--mario-green, #349439)' }} />,
      label: tp('table.members'),
      value: org.member_count ?? 0,
      tint: 'color-mix(in srgb, var(--mario-green, #349439) 6%, transparent)',
    },
    {
      key: 'agents',
      icon: <RobotOutlined style={{ color: '#13c2c2' }} />,
      label: <ColumnTips label={tp('table.agents')} term="agent" />,
      value: org.agent_count ?? 0,
      tint: 'rgba(19, 194, 194, 0.06)',
    },
    {
      key: 'projects',
      icon: <FolderOpenOutlined style={{ color: '#1890ff' }} />,
      label: tp('table.projects'),
      value: org.project_count ?? 0,
      tint: 'rgba(24, 144, 255, 0.06)',
    },
    {
      key: 'activeRoles',
      icon: <SafetyCertificateOutlined style={{ color: '#7c6cf0' }} />,
      label: <Tips label={tp('table.activeRoles')} term="role" size="small" />,
      value: org.active_role_count ?? 0,
      tint: 'rgba(124, 108, 240, 0.06)',
    },
  ]
}
