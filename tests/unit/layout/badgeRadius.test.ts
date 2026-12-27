/**
 * 数字徽标圆角回归 —— 盯住「只有上生产才暴露」的一类问题。
 *
 * 本地 ui-audit 在 390 宽跑 notifications 页时默认皮肤下没有未读徽标，
 * 生产 guest 账号有 6 条未读，`.ant-badge-count` 以 10px / 22×22 被
 * `auditRadius()` 抓出（antd 12px 字号下默认数值徽标是 9px 圆角）。
 * jsdom 不做真实布局，所以这里断言样式契约本身：index.css 必须给
 * `.ant-badge` 下的数字徽标显式收敛到 ≤8px；有人删掉这条兜底就立刻变红。
 *
 * 真实几何由 `scripts/ui-audit.mjs` 在 Chromium 里复核（生产 base 已实测）。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(__dirname, '../../../src')
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('数字徽标圆角 ≤ 8px', () => {
  it('index.css 给 .ant-badge 下的 .ant-badge-count 声明 ≤8px 圆角', () => {
    const css = stripComments(readFileSync(join(SRC, 'index.css'), 'utf8'))

    const rule = css.match(/(\.ant-badge\s+\.ant-scroll-number\.ant-badge-count,)[^{]*\{([^}]*)\}/)
    expect(rule, 'index.css 应有一条针对 .ant-badge .ant-badge-count 的圆角规则').not.toBeNull()

    const radius = rule![2].match(/border-radius:\s*(\d+)px/)
    expect(radius, '该规则必须写像素圆角（百分比会把徽标变成圆形，不受约束）').not.toBeNull()
    expect(parseInt(radius![1], 10), '徽标圆角必须 ≤8px').toBeLessThanOrEqual(8)
  })

  it('不允许用 !important 压 antd 内部样式（避免后续主题覆盖失效）', () => {
    const css = stripComments(readFileSync(join(SRC, 'index.css'), 'utf8'))
    const block = css.slice(css.indexOf('.ant-badge .ant-badge-count'))
    const ruleBody = block.slice(0, block.indexOf('}'))
    expect(ruleBody).not.toContain('!important')
  })
})
