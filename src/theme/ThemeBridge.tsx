/**
 * ThemeBridge —— 把「当前皮肤」换算成 antd 主题并下发给所有 antd 组件
 *
 * 为什么需要桥：antd 的颜色（文字/链接/面板/边框/主色）来自 ThemeConfig，
 * 而皮肤是 CSS 变量 + localStorage。两边必须有一个换算点，否则就是老问题：
 * 皮肤说红、antd 说绿，同一页面上三种主色打架。
 *
 * 皮肤切换由 theme/palettes.ts 的 applyPalette() 派发 PX_PALETTE_CHANGED_EVENT，
 * 这里监听并重新换算；首屏用 localStorage 里用户选过的那套。
 */
import React, { useEffect, useMemo, useState } from 'react'
import { ConfigProvider } from 'antd'
import {
  PALETTES,
  DEFAULT_PALETTE_ID,
  PX_PALETTE_CHANGED_EVENT,
  readSavedPaletteId,
  type PaletteDef,
} from './palettes'
import { accessiblePair, paletteToAntdTheme } from './tokens'

function resolvePalette(id: string | null | undefined): PaletteDef {
  return (
    PALETTES.find((p) => p.id === id) ||
    PALETTES.find((p) => p.id === DEFAULT_PALETTE_ID) ||
    PALETTES[0]
  )
}

export function paletteToThemeConfig(palette: PaletteDef) {
  const ink = palette.vars['--mario-black']
  const primary = accessiblePair(palette.vars['--mario-red'], ink)
  const gold = accessiblePair(palette.vars['--mario-gold'], ink)
  return paletteToAntdTheme({
    sky: palette.vars['--mario-sky'],
    panel: palette.vars['--mario-white'],
    ink,
    red: palette.vars['--mario-red'],
    gold: palette.vars['--mario-gold'],
    goldDark: palette.vars['--mario-gold-dark'],
    green: palette.vars['--mario-green'],
    blue: palette.vars['--mario-blue'],
    primaryBg: primary.bg,
    onPrimary: primary.on,
    goldBg: gold.bg,
    onGold: gold.on,
  })
}

export const ThemeBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [paletteId, setPaletteId] = useState<string>(() => readSavedPaletteId())

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail
      setPaletteId((prev) => detail?.id || readSavedPaletteId() || prev)
    }
    window.addEventListener(PX_PALETTE_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(PX_PALETTE_CHANGED_EVENT, onChange)
  }, [])

  const theme = useMemo(() => paletteToThemeConfig(resolvePalette(paletteId)), [paletteId])

  return <ConfigProvider theme={theme}>{children}</ConfigProvider>
}

export default ThemeBridge
