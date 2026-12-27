/**
 * 设计令牌回归 —— 盯住「颜色/圆角/底色」这三类反复回潮的视觉缺陷。
 *
 * 背景（真实线上缺陷）：
 * - 主按钮（红底）文字被全局 `[class*='ant-'] { color: 墨色 }` 刷成墨色，
 *   红底墨字对比度约 2.6:1，登录页「使用 GitHub 登录」几乎看不见；
 * - 入口 antd 主题写死 #00b96b（旧主色绿），与皮肤（马里奥红/蓝）并存，
 *   同一页面出现红/绿/蓝三种「主色」。
 *
 * 本文件把修复后的契约固化：任何色板 × 任何有色底，前景对比度 ≥4.5；
 * 换算出 antd token 后颜色必须来自皮肤而不是旧绿；页面底色只由令牌驱动。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { PALETTES } from '../../../src/theme/palettes'
import { accessiblePair, contrastRatio, luminance, pickOnColor, paletteToAntdTheme } from '../../../src/theme/tokens'

const SRC = join(__dirname, '../../../src')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

describe('色板前景色（有色底上的文字）', () => {
  it('每套色板的主按钮「实心底」与前景对比度 ≥4.5（过亮品牌色会被压深）', () => {
    for (const p of PALETTES) {
      const bg = p.vars['--mario-red-solid']
      const on = p.vars['--px-on-primary']
      expect(on, `${p.id} 缺 --px-on-primary`).toBeTruthy()
      expect(contrastRatio(bg, on), `${p.id} 主色实心底前景对比度不足`).toBeGreaterThanOrEqual(4.5)
      // 装饰用的品牌原色必须保留（色相识别靠它）
      expect(p.vars['--mario-red']).toBeTruthy()
    }
  })

  it('每套色板的金底实心底与前景对比度 ≥4.5', () => {
    for (const p of PALETTES) {
      const bg = p.vars['--mario-gold-solid']
      const on = p.vars['--px-on-gold']
      expect(contrastRatio(bg, on), `${p.id} 金底实心底前景对比度不足`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('pickOnColor 在深底上给白字、亮底上给墨字', () => {
    expect(pickOnColor('#1f2430', '#1f2430')).toBe('#ffffff')
    expect(pickOnColor('#fbd000', '#1f2430')).toBe('#1f2430')
    // 品牌红（#e52521）上白字对比度高于墨字
    expect(pickOnColor('#e52521', '#1f2430')).toBe('#ffffff')
  })
})

describe('皮肤 → antd 主题换算', () => {
  const themeOf = (id: string) => {
    const p = PALETTES.find((x) => x.id === id)!
    const ink = p.vars['--mario-black']
    const primary = accessiblePair(p.vars['--mario-red'], ink)
    const gold = accessiblePair(p.vars['--mario-gold'], ink)
    return paletteToAntdTheme({
      sky: p.vars['--mario-sky'],
      panel: p.vars['--mario-white'],
      ink,
      red: p.vars['--mario-red'],
      gold: p.vars['--mario-gold'],
      goldDark: p.vars['--mario-gold-dark'],
      green: p.vars['--mario-green'],
      blue: p.vars['--mario-blue'],
      primaryBg: primary.bg,
      onPrimary: primary.on,
      goldBg: gold.bg,
      onGold: gold.on,
    })
  }

  it('主色/链接/面板/文字都来自皮肤，不再是旧主色绿', () => {
    for (const p of PALETTES) {
      const t = themeOf(p.id).token
      expect(t.colorPrimary).toBe(p.vars['--mario-red-solid'])
      expect(t.colorTextLightSolid).toBe(p.vars['--px-on-primary'])
      expect(t.colorLink).toBe(p.vars['--mario-blue'])
      expect(t.colorBgContainer).toBe(p.vars['--mario-white'])
      expect(t.colorText).toBe(p.vars['--mario-black'])
      expect(String(t.colorPrimary).toLowerCase()).not.toBe('#00b96b')
      expect(String(t.colorLink).toLowerCase()).not.toBe('#00b96b')
    }
  })

  it('深色皮肤的文字与面板方向正确（浅字深底）', () => {
    const t = themeOf('tokyonight').token
    expect(luminance(t.colorBgContainer)).toBeLessThan(luminance(t.colorText))
    const light = themeOf('super-mario').token
    expect(luminance(light.colorBgContainer)).toBeGreaterThan(luminance(light.colorText))
  })

  it('圆角不随皮肤变化且 ≤8px', () => {
    for (const p of PALETTES) {
      const t = themeOf(p.id)
      expect(t.token.borderRadius).toBeLessThanOrEqual(8)
      expect(t.components.Card.borderRadius).toBeLessThanOrEqual(8)
      expect(t.components.Button.borderRadius).toBeLessThanOrEqual(8)
    }
  })
})

describe('样式源码纪律', () => {
  const files = walk(SRC).filter((f) => !f.endsWith('.d.ts'))

  it('src 下不再出现旧主色 #00b96b（统一走皮肤令牌）', () => {
    const hits = files
      .filter((f) => f.endsWith('.css') || f.endsWith('.ts') || f.endsWith('.tsx'))
      .filter((f) => !f.includes('/themes/')) // 编辑器皮肤（写字板纸张）是独立预设，另行治理
      .filter((f) => readFileSync(f, 'utf8').includes('#00b96b'))
      .map((f) => f.replace(SRC, 'src'))
    expect(hits).toEqual([])
  })

  it('页面级卡片/容器圆角不再超过 8px（src 非编辑器皮肤）', () => {
    const bad: string[] = []
    for (const f of files) {
      if (!f.endsWith('.css') || f.includes('/themes/')) continue
      const text = readFileSync(f, 'utf8')
      for (const m of text.matchAll(/border-radius:\s*(\d+)px/g)) {
        if (Number(m[1]) > 8) bad.push(`${f.replace(SRC, 'src')}: ${m[0]}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('文档底色由皮肤令牌驱动，不写死浅灰', () => {
    const indexCss = readFileSync(join(SRC, 'index.css'), 'utf8')
    expect(indexCss).toMatch(/background-color:\s*var\(--mario-sky/)
    // body 规则块（含注释）之外不允许再写死 #f5f5f5；注释里可以说明历史原因
    const bodyRule = indexCss.slice(0, indexCss.indexOf('\na {')).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(bodyRule.includes('#f5f5f5')).toBe(false)
  })
})
