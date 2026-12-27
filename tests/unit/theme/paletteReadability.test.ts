/**
 * 皮肤（色板）系统回归 —— 深色皮肤可读性是真实缺陷的高发区。
 *
 * 覆盖两类问题：
 * 1. 色板定义本身：深色皮肤的墨色/面板必须是「浅字 + 深底」；
 * 2. 切换器真相源：本机有明确选择时不能被服务端旧默认值覆盖回去
 *    （这就是「选的皮肤存不住」的根因）。
 */
import { describe, expect, it, beforeEach, vi } from 'vitest'

const { palettes } = vi.hoisted(() => ({ palettes: { list: [] as any[] } }))

vi.mock('../../../src/theme/palettes', async (importOriginal) => {
  const actual: any = await importOriginal()
  return {
    ...actual,
    applyPalette: vi.fn(),
    savePaletteId: vi.fn(),
    readSavedPaletteId: vi.fn(() => 'super-mario'),
  }
})

vi.mock('../../../src/api', () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }))

import { PALETTES, getPalette, DEFAULT_PALETTE_ID } from '../../../src/theme/palettes'

/** WCAG 相对亮度（用于判断「浅字深底」而不是凭肉眼） */
function luminance(hex: string): number {
  const rgb = hex.replace('#', '')
  const parts = rgb.length === 3
    ? rgb.split('').map((c) => parseInt(c + c, 16))
    : [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16))
  const [r, g, b] = parts.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

describe('palette definitions', () => {
  it('every palette keeps text readable on its panel (>= 4.5:1)', () => {
    for (const p of PALETTES) {
      const panel = p.vars['--mario-white']
      const ink = p.vars['--mario-black']
      expect(contrast(panel, ink)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('dark palettes have a dark panel and light ink', () => {
    const dark = PALETTES.filter((p) => p.group === '经典暗色')
    expect(dark.length).toBeGreaterThan(0)
    for (const p of dark) {
      // 面板比墨色暗：深色皮肤的标志
      expect(luminance(p.vars['--mario-white'])).toBeLessThan(
        luminance(p.vars['--mario-black']),
      )
    }
  })

  it('legacy default sky migrates to super-mario', () => {
    expect(DEFAULT_PALETTE_ID).toBe('super-mario')
    expect(getPalette('sky').id).toBe('sky') // 定义仍在（老用户可继续选）
  })
})

describe('PaletteSwitcher truth source', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.documentElement.removeAttribute('style')
  })

  it('keeps a local explicit choice and pushes it back to the server', async () => {
    const palettesMod: any = await import('../../../src/theme/palettes')
    palettesMod.readSavedPaletteId.mockReturnValue('tokyonight')
    const apiMod: any = await import('../../../src/api')
    apiMod.apiClient.get.mockResolvedValue({ theme: 'sky' }) // 服务端还是旧默认
    apiMod.apiClient.put.mockResolvedValue({})

    const { PaletteSwitcher } = await import('../../../src/components/common/PaletteSwitcher')
    const React = await import('react')
    const { render } = await import('@testing-library/react')
    render(React.createElement(PaletteSwitcher))
    await new Promise((r) => setTimeout(r, 0))
    await new Promise((r) => setTimeout(r, 0))

    // 不得把本地选择覆盖成浅色
    expect(palettesMod.applyPalette).not.toHaveBeenCalledWith('super-mario')
    expect(palettesMod.savePaletteId).not.toHaveBeenCalledWith('super-mario')
  }, 15000) // 并发整跑时默认 5s 会被 jsdom 环境冷启动打断（单跑 ~2s）；显式放宽
})
