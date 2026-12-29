/**
 * 页面信息层级统一契约：全站页头收敛到统一 PageHeader。
 *
 * 背景：此前各页面各拼 page-header（裸 div + Title、flex-between 分栏、只有 PageIntro），
 * 同一页面甚至出现顶部 PageIntro 与卡片内 Alert 两条同义说明。本测试把「统一页头」
 * 落成可回归的契约：
 *   - src 下不再有裸 `className="page-header"`
 *   - ≥8 个核心页面从 components/common 导入 PageHeader
 *   - 指挥中心不再出现重复的「统一指挥视图」说明条
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(process.cwd(), 'src')

function walk(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walk(full))
    else if (name.endsWith('.ts') || name.endsWith('.tsx')) out.push(full)
  }
  return out
}

function read(rel: string): string {
  return readFileSync(join(SRC, rel), 'utf8')
}

describe('PageHeader 统一页头契约', () => {
  it('src 下不再出现裸 className="page-header"（定义文件注释除外）', () => {
    const offenders = walk(SRC)
      .filter(f => !f.endsWith('components/common/PageHeader.tsx'))
      .filter(f => /className="page-header"/.test(readFileSync(f, 'utf8')))
      .map(f => relative(process.cwd(), f))
    expect(offenders).toEqual([])
  })

  it('≥8 个核心页面从 components/common 导入并使用 PageHeader', () => {
    const pages = [
      'pages/Dashboard.tsx',
      'pages/projects/ProjectsHeader.tsx',
      'pages/Kanban.tsx',
      'pages/Notifications.tsx',
      'pages/Settings.tsx',
      'pages/Organizations.tsx',
      'pages/CommandCenter.tsx',
      'pages/Profile.tsx',
      'pages/ContextRules.tsx',
      'pages/CreateContextRule.tsx',
      'pages/OrganizationDetail.tsx',
      'pages/OrganizationRoles.tsx',
      'pages/UserManagement.tsx',
      'pages/UserProfilePage.tsx',
      'pages/Workflows.tsx',
      'pages/agents/AgentsPage.tsx',
      'pages/agents/AgentDetailPage.tsx',
      'pages/RuleMarketplace.tsx',
      'pages/CreateTask.tsx',
      'pages/CustomPrompts.tsx',
      'pages/MCPInstallation.tsx',
      'pages/APIDocumentation.tsx',
      'pages/components/TaskDetail/TaskDetailHeader.tsx',
    ]

    const adopted = pages.filter(rel => {
      try {
        const body = read(rel)
        return /from ['"][^'"]*components\/common['"]/.test(body) && /<PageHeader\b/.test(body)
      } catch {
        return false
      }
    })

    expect(adopted.length).toBeGreaterThanOrEqual(8)
    // 清单内每个页面都必须纳入，避免「挑几个改完就算」
    expect(adopted).toEqual(pages)
  })

  it('指挥中心不再有重复的「统一指挥视图」说明条', () => {
    const body = read('pages/CommandCenter.tsx')
    expect(body).not.toMatch(/统一指挥视图/)
    // 页内说明只保留 PageHeader 的 intro 一处
    const introCount = (body.match(/page-intro:commandCenter/g) || []).length
    expect(introCount).toBeLessThanOrEqual(1)
  })

  it('PageHeader 渲染 title/summary/actions 三段结构', () => {
    const body = read('components/common/PageHeader.tsx')
    expect(body).toMatch(/ui-page-header__row/)
    expect(body).toMatch(/ui-page-header__titles/)
    expect(body).toMatch(/ui-page-header__actions/)
    expect(body).toMatch(/<PageIntro/)
  })
})
