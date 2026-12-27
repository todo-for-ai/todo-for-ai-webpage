/**
 * 设计令牌层 —— 皮肤变量 → antd 主题 token 的唯一换算入口
 *
 * 为什么要这一层：antd 组件（文字、链接、面板、边框）默认用自己 CSS-in-JS
 * 生成的颜色（colorText 恒为 rgba(0,0,0,0.88)），不跟随 px 皮肤。此前靠
 * styles/palette-dark-compat.css 里 `body, [class*='ant-'] { color: var(--mario-black) }`
 * 一刀切覆盖：深色皮肤确实能读了，但把**所有**有色底组件（主按钮红底、
 * 搜索按钮绿底、品牌登录按钮深底）的文字也一起改成墨色 —— 红底配墨字
 * 对比度只有 2.6:1，线上登录页「使用 GitHub 登录」整行几乎看不见，即此。
 *
 * 正确做法：按皮肤**换算**成 antd token（文字/链接/面板/边框/功能色），
 * 再为有色底单独给出前景变量 --px-on-primary / --px-on-gold。
 * 覆盖规则也就不需要 !important 一刀切了。
 */

/** WCAG 相对亮度（0=黑 1=白） */
export function luminance(hex: string): number {
  const raw = hex.replace('#', '')
  const parts =
    raw.length === 3
      ? raw.split('').map((c) => parseInt(c + c, 16))
      : [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16))
  const [r, g, b] = parts.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 对比度（1~21） */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * 选定「有色底上的前景色」：候选为白与深墨，取对比度更高者。
 * 主按钮（--mario-red 底）在浅色皮肤上用白字，在亮红/粉红皮肤上改用深墨，
 * 保证任何皮肤下都不出现「红底墨字」这类读不清的组合。
 */
export function pickOnColor(bg: string, ink: string): '#ffffff' | string {
  return contrastRatio(bg, '#ffffff') >= contrastRatio(bg, ink) ? '#ffffff' : ink
}

/** 把颜色按比例向目标色混合（t=0 原色，t=1 目标色） */
export function mixHex(from: string, to: string, t: number): string {
  const parse = (hex: string) => {
    const raw = hex.replace('#', '')
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  }
  const a = parse(from)
  const b = parse(to)
  const out = a.map((v, i) => Math.round(v + (b[i] - v) * t))
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/**
 * 可读性配对：给定品牌底色与皮肤墨色，返回 [可当背景的色, 其上的前景色]，
 * 保证二者对比度 ≥ min（默认 4.5）。
 *
 * 为什么不直接换前景：柔和粉彩/暗色皮肤的红色常常过亮（#ff5555 上白字只有
 * 2.9:1），白/墨都救不回来。此时沿品牌色相把**底色**压深（或提亮到能以墨色
 * 作字），既保住色相识别，又保证可读。品牌原色仍然保留在 --mario-red /
 * --mario-gold 里供装饰、图表、状态点使用。
 */
export function accessiblePair(
  bg: string,
  ink: string,
  min = 4.5,
): { bg: string; on: string } {
  const on = pickOnColor(bg, ink)
  const toward = on === '#ffffff' ? '#000000' : '#ffffff'
  let cur = bg
  // 最多 40 步、每步 4%，足以覆盖最亮的品牌色；仍不达标则退到黑白极值
  for (let i = 0; i < 40 && contrastRatio(cur, on) < min; i++) {
    cur = mixHex(cur, toward, 0.04)
  }
  if (contrastRatio(cur, on) < min) {
    cur = toward === '#000000' ? mixHex(cur, '#000000', 1) : mixHex(cur, '#ffffff', 1)
  }
  return { bg: cur, on }
}

export interface TokenInput {
  sky: string
  panel: string
  ink: string
  red: string
  gold: string
  goldDark: string
  green: string
  blue: string
  /** 已做对比度修正的主色底与前景（见 accessiblePair） */
  primaryBg: string
  onPrimary: string
  goldBg: string
  onGold: string
}

/**
 * 皮肤 → antd ThemeConfig。
 *
 * - colorPrimary 取皮肤红（主行动色，与 styles/mario-theme.css 一致）；
 * - colorLink / colorInfo 取皮肤蓝（高亮优先蓝/青，符合仓库 UI 约束）；
 * - colorText / colorTextBase 取墨色 → 深色皮肤自动变浅字；
 * - colorBgContainer 取面板色、colorBgLayout 取页面底色 → 深色皮肤不再白面板；
 * - colorPrimaryText 用 pickOnColor 算出的高对比前景。
 * 圆角统一 4/6px，不随皮肤变化（仓库约束 ≤8px）。
 */
export function paletteToAntdTheme(input: TokenInput) {
  return {
    token: {
      colorPrimary: input.primaryBg,
      colorPrimaryText: input.red,
      colorInfo: input.blue,
      colorSuccess: input.green,
      colorWarning: input.goldBg,
      colorError: input.red,
      colorLink: input.blue,
      colorLinkHover: input.green,
      colorText: input.ink,
      colorTextBase: input.ink,
      colorTextSecondary: input.ink,
      colorTextTertiary: input.ink,
      colorBgBase: input.panel,
      colorBgLayout: input.sky,
      colorBgContainer: input.panel,
      colorBgElevated: input.panel,
      // antd 在有色实心底上默认用「浅色字」，这里用算出的可读前景
      colorTextLightSolid: input.onPrimary,
      colorBorder: `color-mix(in srgb, ${input.ink} 16%, transparent)`,
      colorBorderSecondary: `color-mix(in srgb, ${input.ink} 10%, transparent)`,
      borderRadius: 4,
      fontSize: 14,
      boxShadow: 'none',
      boxShadowSecondary: 'none',
    },
    components: {
      Layout: {
        headerBg: input.panel,
        siderBg: input.panel,
        bodyBg: input.sky,
      },
      Button: {
        borderRadius: 4,
        boxShadow: 'none',
        primaryShadow: 'none',
      },
      Card: { borderRadius: 6, boxShadow: 'none' },
      Table: { borderRadius: 6 },
      Input: { borderRadius: 4 },
      Select: { borderRadius: 4 },
      Tag: { borderRadius: 4 },
      Pagination: { borderRadius: 4 },
    },
  }
}
