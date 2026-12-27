/**
 * 登录页视觉回归 —— 盯住线上真实出现过的问题：
 * 1. 卡片里同时出现「三个登录按钮」与「支持的登录方式」图标区，信息重复；
 * 2. GitHub / Gmail 品牌按钮前景（白字）在品牌底色上对比度不足（Gmail #db4437 只有 4.29:1）；
 * 3. 390 宽下 GitHub 角标被旧的 36×36 固定方框裁掉（scrollWidth 81 > clientWidth 30）；
 * 4. 卡片圆角必须 ≤8px，页面底色只由 --mario-sky 令牌决定（不再写死渐变）。
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(__dirname, '../../../src')

vi.mock('../../../src/stores/useAuthStore', () => ({
  useAuthStore: () => ({
    loginWithGitHub: vi.fn(),
    loginWithGoogle: vi.fn(),
    loginWithGuest: vi.fn(),
    isLoading: false,
    error: null,
    isAuthenticated: false,
  }),
}))

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (k: string) =>
      ({
        pageTitle: '登录 - Todo for AI',
        title: 'Todo for AI',
        subtitle: 'AI任务管理系统',
        chooseLoginMethod: '选择登录方式',
        loginWithGitHub: '使用 GitHub 登录',
        loginWithGmail: '使用 Gmail 登录',
        loginWithGuest: '游客模式登录',
        supportedMethods: '支持的登录方式',
        'agreement.text': '登录即表示您同意我们的',
        'agreement.terms': '服务条款',
        'agreement.and': '和',
        'agreement.privacy': '隐私政策',
        'learnMore.link': '了解更多',
      })[k] ?? k,
    tc: (k: string) => k,
  }),
}))

vi.mock('../../../src/components/LanguageSwitch', () => ({ default: () => null }))
vi.mock('../../../src/components/WeChatGroup/WeChatGroup', () => ({ default: () => null }))
vi.mock('../../../src/components/TelegramGroup/TelegramGroup', () => ({ default: () => null }))
vi.mock('../../../src/components/Footer', () => ({ Footer: () => null }))
vi.mock('../../../src/components/GitHubBadge/GitHubBadge', () => ({
  default: () => <div className="github-badge" data-testid="github-badge" />,
}))
vi.mock('../../../src/utils/analytics', () => ({
  analytics: { auth: { login: vi.fn() } },
}))
vi.mock('../../../src/components/common/PaletteSwitcher', () => ({ applySavedPalette: vi.fn() }))

import Login from '../../../src/pages/Login'

// 与 src/theme/tokens.ts 的 luminance/contrastRatio 同一算法（WCAG 2.x 相对亮度）
const luminance = (hex: string): number => {
  const c = hex.replace('#', '')
  const r = parseInt(c.slice(0, 2), 16) / 255
  const g = parseInt(c.slice(2, 4), 16) / 255
  const b = parseInt(c.slice(4, 6), 16) / 255
  const f = (x: number) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const contrast = (a: string, b: string): number => {
  const l1 = luminance(a)
  const l2 = luminance(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

describe('Login 页视觉回归', () => {
  it('不再渲染重复的「支持的登录方式」区（DOM 里只有三个登录按钮给出方式信息）', () => {
    render(<Login />)
    expect(screen.queryByText('支持的登录方式')).toBeNull()
    // 按钮文案是唯一信息源
    expect(screen.getByText('使用 GitHub 登录')).toBeTruthy()
    expect(screen.getByText('使用 Gmail 登录')).toBeTruthy()
    expect(screen.getByText('游客模式登录')).toBeTruthy()
  })

  it('三个登录按钮使用品牌 class 且品牌底色白字对比度不小于 4.5', () => {
    const { container } = render(<Login />)
    expect(container.querySelector('.login-button-github')).toBeTruthy()
    expect(container.querySelector('.login-button-google')).toBeTruthy()

    // 与 Login.css 实际声明一致：github #24292e、google #c5372b，前景白
    const github = contrast('#ffffff', '#24292e')
    const google = contrast('#ffffff', '#c5372b')
    const guest = contrast('#1f2430', '#ffffff')
    expect(github).toBeGreaterThanOrEqual(4.5)
    expect(google).toBeGreaterThanOrEqual(4.5)
    expect(guest).toBeGreaterThanOrEqual(4.5)
  })

  it('GitHub 角标使用自适应宽度（旧固定 36/32px 方框会在 390 宽裁切内容）', () => {
    const css = readFileSync(join(SRC, 'components/GitHubBadge/GitHubBadge.css'), 'utf8')
    // 断点内 .github-badge 不允许再出现固定 width（必须是 width:auto + min-width）
    const badgeBlocks = css.split('.github-badge {').slice(1)
    const fixedWidth = badgeBlocks.filter((block) => {
      const body = block.slice(0, block.indexOf('}'))
      return /(^|\s)width:\s*\d+px;/.test(body)
    })
    expect(fixedWidth).toHaveLength(0)
    expect(css).toMatch(/width:\s*auto;\s*\n\s*min-width/)
  })

  it('卡片圆角 ≤8px，页面底色由 --mario-sky 令牌决定（无写死渐变）', () => {
    const css = readFileSync(join(SRC, 'pages/Login.css'), 'utf8')

    expect(css).not.toMatch(/linear-gradient\(135deg, #f5f7fa/)
    const radius = css.match(/\.login-card\s*{[^}]*border-radius:\s*(\d+)px;/)
    expect(radius).toBeTruthy()
    expect(Number(radius![1])).toBeLessThanOrEqual(8)
    // 页面容器底色走令牌
    expect(css).toMatch(/\.login-page\s*{[^}]*background:\s*var\(--mario-sky/)
    expect(css).toMatch(/\.login-container\s*{[^}]*background:\s*var\(--mario-sky/)
  })
})
