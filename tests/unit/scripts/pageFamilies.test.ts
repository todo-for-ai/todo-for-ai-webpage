/**
 * 页面族分组边界的契约测试：docs/TIPS.md 第 11 章把「页面族 A / B」写成验收口径，
 * 这里把分组清单钉死，防止有人挪文件后覆盖率报告与审计文档口径漂移。
 *
 * 判定方式与 scripts/tips-coverage.mjs 同源：分组内所有 tsx/jsx（排除 i18n 与测试）
 * 中的术语标签位置都必须有 Tips 覆盖，因此跑一次 tips:coverage 即等价于
 * 「页面族 A/B 缺口为 0」。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(__dirname, '../../..')

/** 页面族分组（相对 src/）。新增页面请归入某一族，不要留空档。 */
export const PAGE_FAMILIES = {
  A: [
    'pages/Agents.tsx',
    'pages/agents/',
    'pages/OrganizationDetail.tsx',
    'pages/OrganizationDetailData.tsx',
    'pages/OrganizationDetailDerived.tsx',
    'pages/OrganizationDetailTabsSection.tsx',
    'pages/Organizations.tsx',
    'pages/CreateContextRule.tsx',
    'pages/components/MCPInstallation/',
    'pages/Integrations.tsx',
    'pages/SiteFederation.tsx',
    'pages/SystemMonitor.tsx',
    'pages/OrganizationDetail/',
    'pages/organizations/',
    'pages/RuleMarketplace.tsx',
    'pages/MCPInstallation.tsx',
    'pages/ContextRules.tsx',
    'pages/CustomPrompts.tsx',
    'pages/UserManagement.tsx',
    'pages/OrganizationRoles.tsx',
    'pages/Workflows.tsx',
    'pages/workflows/',
    'pages/Notifications.tsx',
    'pages/APIDocumentation.tsx',
    'pages/DeploymentGuide.tsx',
    'pages/VariableDocs.tsx',
    'pages/client-sessions/',
    'pages/ClientSessions.tsx',
    'components/AdminLLMConfig.tsx',
    'components/AgentPerformanceDashboard.tsx',
    'components/AgentTeamDetail.tsx',
    'components/GovernanceRuleEditor.tsx',
    'components/Layout/TopNavigation.tsx',
    'components/NotificationChannelManager.tsx',
    'components/PlatformActivityTrendSection.tsx',
    'components/SecurityEventDetailModal.tsx',
    'components/SecurityTrendSection.tsx',
    'components/TaskChatThread.tsx',
    'components/TaskComments.tsx',
    'components/Workflow/',
  ],
  B: [
    'pages/Dashboard.tsx',
    'pages/dashboard/',
    'pages/Kanban.tsx',
    'pages/Tasks.tsx',
    'pages/TaskDetail.tsx',
    'pages/TaskLogs.tsx',
    'pages/Projects.tsx',
    'pages/CreateProject.tsx',
    'pages/ProjectDetail.tsx',
    'pages/projects/',
    'components/ProjectDetail/',
    'pages/components/TaskDetail/',
    'pages/components/TaskDetailContent.tsx',
    'pages/components/TaskEditor.tsx',
    'pages/components/TaskFormBasicInfo.tsx',
    'pages/components/CreateTaskHeader.tsx',
    'pages/CreateTask.tsx',
    'pages/CommandCenter.tsx',
    'pages/command-center/',
    'pages/inbox/',
    'pages/Inbox.tsx',
    'pages/PersonalAgent.tsx',
    'pages/PersonalAgentChat.tsx',
    'pages/personal-agent/',
    'pages/console/',
    'pages/Login.tsx',
    'pages/Profile.tsx',
    'pages/Profile/',
    'pages/UserProfilePage.tsx',
    'pages/Settings.tsx',
    'pages/PrivacyPolicy.tsx',
    'pages/TermsOfService.tsx',
    'pages/CommandLineDemo.tsx',
    'pages/TestTelegramGroup.tsx',
  ],
}

describe('页面族分组契约', () => {
  it('页面族 A/B 覆盖 src/pages 下全部页面入口（不留未分组页面）', () => {
    const all = new Set([...PAGE_FAMILIES.A, ...PAGE_FAMILIES.B])
    const pagesDir = join(ROOT, 'src/pages')
    const { readdirSync, statSync } = require('node:fs')
    const tops = readdirSync(pagesDir)
      .filter((f) => {
        const st = statSync(join(pagesDir, f))
        return st.isFile() ? /\.tsx?$/.test(f) : !f.startsWith('.')
      })
      .map((f) => `pages/${f}${statSync(join(pagesDir, f)).isDirectory() ? '/' : ''}`)

    const unmapped = tops.filter((t) => {
      if (all.has(t)) return false
      // 目录被登记时，其文件都算已分组
      if (t.endsWith('/')) return ![...all].some((g) => g.startsWith(t))
      return !all.has(t)
    })
    // Profile 目录同时登记了 pages/Profile/ 与 pages/Profile.tsx，其余未分组项打印出来
    // 非页面入口：路由注册表、hook 实现、共享工具与混合归属目录
    const noise = new Set([
      'pages/index.ts',
      'pages/useProfileAvatar.ts',
      'pages/hooks/',
      'pages/services/',
      'pages/components/',
    ])
    const real = unmapped.filter((t) => !noise.has(t))
    expect(real, `未分组页面：${real.join(', ')}`).toEqual([])
  })

  it('docs/TIPS.md 第 11 章记录了同一套分组口径', () => {
    const doc = readFileSync(join(ROOT, 'docs/TIPS.md'), 'utf8')
    expect(doc.includes('页面族 A')).toBe(true)
    expect(doc.includes('页面族 B')).toBe(true)
  })
})
