/**
 * 通用外壳与浮层回归 —— 盯住真实浏览器审计出的一类问题：
 *
 * 右下角社群球（WeChatGroup / TelegramGroup）与左下角色板切换器都是
 * `position: fixed`，位置写死 `bottom: 20px / 14px` 后直接压在页脚版权行上。
 * 1440 / 1024 / 768 / 390 四个宽度实测相交面积分别是 111×46、111×46、103×40、
 * 48×41（社群球）与 55×30（色板切换器），页脚文字被浮层盖住。
 *
 * 修复方式：页脚实际高度由 `--px-footer-reserve` 令牌按断点声明（70/64/56px），
 * 所有 fixed 浮层用 `calc(var(--px-footer-reserve) + Npx)` 计算 bottom，
 * 于是浮层永远坐在页脚上边缘之上。
 *
 * jsdom 不做真实布局（fixed 位置量不出来），所以这里断言样式契约本身：
 * 一旦有人把 bottom 改回写死值、或删掉页脚占位令牌，用例立刻变红。真实几何
 * 由 `scripts/ui-audit.mjs` 在 Chromium 里复核。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(__dirname, '../../../src')
const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8')

/** 去掉注释，避免把说明文字里的示例值当成真实声明。 */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('fixed 浮层避让页脚', () => {
  it('社群球与色板切换器的 bottom 都由 --px-footer-reserve 推导，而不是写死像素', () => {
    for (const rel of [
      'components/WeChatGroup/WeChatGroup.css',
      'components/TelegramGroup/TelegramGroup.css',
    ]) {
      const css = stripComments(read(rel))
      expect(css, `${rel} 应使用 calc(var(--px-footer-reserve`).toMatch(
        /bottom:\s*calc\(var\(--px-footer-reserve/,
      )
      // 写死的 bottom（20px / 15px / 14px 都是压住页脚的旧值）
      expect(css, `${rel} 不应再有写死的 bottom: 20px`).not.toMatch(/bottom:\s*20px/)
    }

    // 色板切换器位置在 tsx 的 inline style 里
    const switcher = read('components/common/PaletteSwitcher.tsx')
    expect(switcher).toMatch(/bottom:\s*'calc\(var\(--px-footer-reserve/)
    expect(switcher).not.toMatch(/bottom:\s*14,/)
  })

  it('--px-footer-reserve 默认 70px，并在 768/576 断点收缩到 64/56px', () => {
    const theme = stripComments(read('styles/mario-theme.css'))
    expect(theme).toMatch(/--px-footer-reserve:\s*70px/)

    const footer = stripComments(read('components/Footer/Footer.css'))
    // 页脚 padding 在 @media 里收缩，占位令牌必须同步收缩，否则浮层底部会浮空
    const mediaBlocks = footer.split('@media').slice(1)
    expect(mediaBlocks.length, 'Footer.css 至少有两个断点块').toBeGreaterThanOrEqual(2)
    const shrunk = mediaBlocks.map((b) => {
      const m = b.match(/--px-footer-reserve:\s*(\d+)px/)
      return m ? parseInt(m[1], 10) : null
    })
    expect(shrunk.filter((v): v is number => v !== null)).toEqual(
      expect.arrayContaining([64, 56]),
    )
  })
})

describe('GitHub 角标不贴边、窄屏让位', () => {
  it('包裹容器留出呼吸空间（负右外边距不超过 16px），没有回退到 -24px 贴边', () => {
    const css = stripComments(read('components/Layout/TopNavigation.css'))
    const block = css.match(/\.nav-github-badge\s*\{([^}]*)\}/)
    expect(block, '应存在 .nav-github-badge 规则').not.toBeNull()
    const marginRight = block![1].match(/margin-right:\s*(-?\d+)px/)
    expect(marginRight).not.toBeNull()
    // -24px 会把三角形直角压在屏幕边缘；-16px 保留 8px（Header 右 padding 24px）
    expect(Math.abs(parseInt(marginRight![1], 10))).toBeLessThanOrEqual(16)
  })

  it('1023 宽以下隐藏角标，给菜单和头像让位', () => {
    const css = stripComments(read('components/Layout/TopNavigation.css'))
    const media = css.split('@media (max-width: 1023px)')[1] || ''
    expect(media.slice(0, media.indexOf('}', media.indexOf('}') + 1))).toMatch(
      /\.nav-github-badge\s*\{[^}]*display:\s*none/,
    )
  })

  it('三角角标尺寸 50px 且图标位移后仍落在三角可见区（右下半边）', () => {
    // clip-path: polygon(100% 0, 0 0, 100% 100%) → 可见区为从左上到右下的对角线以下
    // 图标 18px、marginTop -23 / marginLeft 17，在 50×50 居中容器里：
    //   图标盒 x ∈ [17+16, 17+34] = [33, 51]（容器中心偏移 16px）
    //   图标盒 y ∈ [-23+16, -23+34] = [-7, 11]
    // 对每个角点校验 (x - left) >= (y - top)：33-17=16 vs -7+23=16 ✓
    const tsx = readFileSync(join(SRC, 'components/GitHubBadge/GitHubBadge.tsx'), 'utf8')
    expect(tsx).toMatch(/width:\s*'50px'/)
    expect(tsx).toMatch(/marginTop:\s*'-23px'/)
    expect(tsx).toMatch(/marginLeft:\s*'17px'/)
  })
})
