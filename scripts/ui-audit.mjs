#!/usr/bin/env node
/**
 * UI 视觉门禁（真实浏览器 / Chromium）
 *
 * 背景：vitest + jsdom 不做真实布局，`display`/`flex-wrap`/媒体查询全不生效，
 * 所以「390 宽下页头按钮组把页面撑到 1092px、表格撑到 1308px」这类横向溢出
 * 单测永远绿。这个脚本用真实 Chromium 逐页复核三类视觉契约：
 *
 *   1. 溢出：document.documentElement.scrollWidth ≤ 视口宽（±1px），无 pageerror；
 *   2. 圆角：可见元素计算样式 borderRadius 的每个角 ≤ 8px（圆形/胶囊/百分比
 *      属于形状而非圆角，豁免）；
 *   3. 对比度：`.ant-btn-primary` 前景与（向上回溯找到的）实色背景 WCAG ≥ 4.5:1。
 *
 * 用法：
 *   node scripts/ui-audit.mjs                     # 1440 + 390 双宽全量审计
 *   node scripts/ui-audit.mjs --assert-mobile     # 只跑 390（快，CI/门禁用）
 *   node scripts/ui-audit.mjs --base=http://127.0.0.1:50131   # 指定后端
 *
 * 违规时逐页打印「页面 / 元素 / 度量」，退出码 1。
 *
 * 端口解析顺序：--base= > UI_AUDIT_BASE_URL > 自动探测 50131（worktree 预览）/
 * 50111（npm run dev 默认）/ 50121（smoke 默认）。探测标准是能拿到 guest token。
 * 本地只访问 127.0.0.1，不做任何外部请求。
 */
import { chromium } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const args = process.argv.slice(2)
const assertMobile = args.includes('--assert-mobile')
const baseFlag = args.find((a) => a.startsWith('--base='))
const TOLERANCE = 1

/** 页面清单：与 scripts/smoke-pages.mjs 的 PAGES 对齐，另加任务详情页。 */
const PAGES = [
  { name: 'dashboard', path: '/todo-for-ai/pages', ready: 'h1, .ant-card' },
  { name: 'agents', path: '/todo-for-ai/pages/agent-collaboration', ready: 'h1, .ant-card' },
  { name: 'workflows', path: '/todo-for-ai/pages/workflows', ready: 'h1, .ant-card' },
  { name: 'command-center', path: '/todo-for-ai/pages/command-center', ready: 'h1, .ant-card' },
  { name: 'client-sessions', path: '/todo-for-ai/pages/client-sessions', ready: 'h1, .ant-card' },
  { name: 'personal-agent', path: '/todo-for-ai/pages/personal-agent', ready: 'h1, .ant-card' },
  { name: 'personal-agent-chat', path: '/todo-for-ai/pages/personal-agent/chat', ready: 'textarea' },
  { name: 'site-federation', path: '/todo-for-ai/pages/site-federation', ready: 'h1, .ant-card' },
  { name: 'console', path: '/todo-for-ai/pages/console', ready: 'body' },
  { name: 'notifications', path: '/todo-for-ai/pages/notifications', ready: '[data-testid="notifications-page"]' },
  { name: 'inbox', path: '/todo-for-ai/pages/inbox', ready: '[data-testid="inbox-page"]' },
  { name: 'projects', path: '/todo-for-ai/pages/projects', ready: 'h1, .ant-card' },
  { name: 'organizations', path: '/todo-for-ai/pages/organizations', ready: 'h1, .ant-card' },
  { name: 'kanban', path: '/todo-for-ai/pages/kanban', ready: 'body' },
  { name: 'task-detail', path: '/todo-for-ai/pages/tasks/1', ready: 'h1, .ant-card' },
]

/** 断点：手机 390（iPhone 12/13/14 逻辑宽）。全量审计再加桌面 1440。 */
const WIDTHS = assertMobile ? [390] : [1440, 390]

function resolveChromium() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), '.cache', 'ms-playwright'),
  ].filter(Boolean)
  for (const root of roots) {
    if (!existsSync(root)) continue
    const dirs = readdirSync(root)
      .filter((d) => /^chromium-[0-9]+$/.test(d))
      .sort((a, b) => parseInt(b.split('-')[1], 10) - parseInt(a.split('-')[1], 10))
    for (const d of dirs) {
      const exe = join(root, d, 'chrome-linux64', 'chrome')
      if (existsSync(exe)) return exe
    }
  }
  return undefined
}

async function guestToken(context, base) {
  const resp = await context.request.get(`${base}/todo-for-ai/api/v1/auth/login/guest`, {
    maxRedirects: 0,
    timeout: 8_000,
  })
  const location = resp.headers()['location'] || ''
  const match = location.match(/access_token=([^&]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

async function resolveBase(context) {
  const candidates = [
    // 显式指定的 base 就是唯一候选：不要静默回退到本地端口，
    // 否则用户以为审计的是生产、实际暴毙成本地 dev server（2026-12-28 踩过）。
    baseFlag ? baseFlag.slice('--base='.length) : null,
    process.env.UI_AUDIT_BASE_URL || null,
    'http://127.0.0.1:50131',
    'http://127.0.0.1:50111',
    'http://127.0.0.1:50121',
  ].filter(Boolean)
  const tried = []
  const explicit = baseFlag || process.env.UI_AUDIT_BASE_URL
  for (const base of explicit ? candidates.slice(0, 1) : candidates) {
    try {
      const token = await guestToken(context, base)
      if (token) return { base, token }
      tried.push(`${base}: no guest token`)
    } catch (err) {
      tried.push(`${base}: ${String(err.message || err).split('\n')[0]}`)
    }
  }
  throw new Error(`没有可用后端：\n  ${tried.join('\n  ')}`)
}

/** 越界定位：找 right 最靠外、且父级还没超出视口的元素（即真正把宽度撑开的那层）。 */
function findBreakers(winW) {
  const out = []
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    if (r.right > winW + 1) {
      const p = el.parentElement
      const pr = p ? p.getBoundingClientRect() : null
      if (pr && pr.right <= winW + 1) {
        const cls = typeof el.className === 'string'
          ? el.className.trim().split(/\s+/).slice(0, 3).join('.')
          : ''
        out.push({ tag: el.tagName.toLowerCase(), cls, right: Math.round(r.right), width: Math.round(r.width) })
      }
    }
  }
  return out.sort((a, b) => b.right - a.right).slice(0, 3)
}

/**
 * 圆角审计：可见元素的计算 borderRadius 每个角 ≤ 8px。
 *
 * 豁免两类（它们是「形状」不是「圆角」，仓库约束针对的是卡片/标签/容器的圆角）：
 *   - 百分比圆角（头像、圆形浮球 borderRadius:50%）；
 *   - 单角 ≥ 短边一半（胶囊按钮、圆形图标底）。
 * 只检查像素值，且只要任一角 > 8 就算违规——T1 之前 Login 卡片 12px、
 * 社群球 25px、Milkdown 12px 都是这样被抓出来的。
 */
function auditRadius() {
  const bad = []
  const px = (v) => (v.endsWith('px') ? parseFloat(v) : null)
  for (const el of document.querySelectorAll('body *')) {
    const st = getComputedStyle(el)
    if (st.display === 'none' || st.visibility === 'hidden') continue
    const r = el.getBoundingClientRect()
    if (r.width < 8 || r.height < 8) continue // 小图标/徽点不构成容器圆角
    const br = st.borderRadius
    if (!br || br === '0px') continue
    const corners = br.split('/')[0].trim().split(/\s+/).map(px)
    if (corners.some((c) => c === null)) continue // 百分比 → 圆形，豁免
    const max = Math.max(...corners)
    if (max <= 8.01) continue
    if (max >= Math.min(r.width, r.height) / 2 - 1) continue // 胶囊/圆形
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter((c) => !c.startsWith('css-dev-only')).slice(0, 2).join('.')
      : ''
    bad.push({ tag: el.tagName.toLowerCase(), cls, radius: br, w: Math.round(r.width), h: Math.round(r.height) })
  }
  return bad.slice(0, 5)
}

/**
 * 主按钮对比度：只审计 `.ant-btn-primary`。品牌按钮（Login 的 GitHub/Gmail）
 * 靠各自 CSS 类覆盖前景，也一并按真实计算样式算，不特判。
 * 整个函数在浏览器里执行，WCAG 公式必须内联，不能引用 Node 作用域的常量。
 */
function auditContrast() {
  const channel = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const contrast = (fg, bg) => {
    const lum = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    const l1 = lum(fg); const l2 = lum(bg)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }
  const isTransparent = (v) => !v || /^(rgba\(0, 0, 0, 0\)|transparent)/i.test(v)
  const rgb = (v) => {
    const m = v && v.match(/\d+/g)
    return m ? m.slice(0, 3).map(Number) : null
  }
  const bad = []
  for (const btn of document.querySelectorAll('.ant-btn-primary')) {
    if (btn.disabled) continue
    const st = getComputedStyle(btn)
    if (st.display === 'none' || st.visibility === 'hidden') continue
    if (btn.getBoundingClientRect().width < 4) continue
    const fg = rgb(st.color)
    let bgValue = st.backgroundColor
    for (let el = btn.parentElement; el && isTransparent(bgValue); el = el.parentElement) {
      bgValue = getComputedStyle(el).backgroundColor
    }
    if (isTransparent(bgValue)) bgValue = 'rgb(255,255,255)'
    const bg = rgb(bgValue)
    if (!fg || !bg) continue
    const ratio = contrast(fg, bg)
    if (ratio < 4.5) {
      bad.push({
        text: btn.textContent.trim().slice(0, 16),
        fg: st.color,
        bg: bgValue,
        ratio: Math.round(ratio * 100) / 100,
      })
    }
  }
  return bad
}

const browser = await chromium.launch({
  executablePath: resolveChromium(),
  args: ['--no-sandbox'],
})
const context = await browser.newContext()
const violations = []

try {
  const { base, token } = await resolveBase(context)
  console.log(`[ui-audit] base=${base} 断点=${WIDTHS.join('/')}`)

  const page = await context.newPage()
  await page.goto(`${base}/todo-for-ai/pages/login`, { waitUntil: 'domcontentloaded' })
  await page.evaluate((t) => {
    localStorage.setItem('auth_token', t)
    localStorage.setItem('access_token', t)
  }, token)

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    for (const spec of PAGES) {
      const errors = []
      const onError = (err) => errors.push(`pageerror: ${String(err.message || err).slice(0, 200)}`)
      page.on('pageerror', onError)
      try {
        await page.goto(`${base}${spec.path}`, { waitUntil: 'domcontentloaded' })
        await page.waitForSelector(spec.ready, { timeout: 20_000 })
        // 等 antd 自适应（Table 列宽 / Space 换行 / 侧栏计算）稳定后再量。
        await page.waitForTimeout(800)
        const m = await page.evaluate((winW) => ({
          docW: document.documentElement.scrollWidth,
          bodyW: document.body.scrollWidth,
          winW: window.innerWidth,
        }), width)
        const breakers = m.docW > m.winW + TOLERANCE
          ? await page.evaluate(findBreakers, width)
          : []
        const badRadius = await page.evaluate(auditRadius)
        const badContrast = await page.evaluate(auditContrast)
        const overflow = m.docW > m.winW + TOLERANCE
        const line = `[ui-audit] ${overflow || errors.length || badRadius.length || badContrast.length ? 'FAIL' : 'ok  '} ${String(width).padEnd(4)} ${spec.name.padEnd(20)} docW=${m.docW} winW=${m.winW} radius=${badRadius.length} contrast=${badContrast.length}`
        console.log(line + (breakers.length ? `  → ${breakers.map((b) => `${b.tag}.${b.cls || '-'} right=${b.right}`).join(' | ')}` : ''))
        if (overflow) {
          violations.push({ page: spec.name, path: spec.path, width, docW: m.docW, winW: m.winW, breakers })
        }
        if (badRadius.length) {
          violations.push({ page: spec.name, path: spec.path, width, radius: badRadius })
        }
        if (badContrast.length) {
          violations.push({ page: spec.name, path: spec.path, width, contrast: badContrast })
        }
        if (errors.length) violations.push({ page: spec.name, path: spec.path, width, errors })
      } catch (err) {
        const message = String(err.message || err).split('\n')[0].slice(0, 200)
        console.log(`[ui-audit] FAIL ${String(width).padEnd(4)} ${spec.name.padEnd(20)} 渲染失败：${message}`)
        violations.push({ page: spec.name, path: spec.path, width, errors: [`render: ${message}`] })
      } finally {
        page.off('pageerror', onError)
      }
    }
  }
} finally {
  await context.close()
  await browser.close()
}

if (violations.length) {
  console.error(`\n[ui-audit] ${violations.length} 项违规：`)
  for (const v of violations) {
    const parts = []
    if (v.docW) {
      parts.push(`溢出 docW=${v.docW} > winW=${v.winW}` + (v.breakers.length ? `（${v.breakers.map((b) => `${b.tag}.${b.cls || '-'}@${b.right}`).join(', ')}）` : ''))
    }
    if (v.radius) {
      parts.push(`圆角>8 ${v.radius.map((r) => `${r.tag}.${r.cls || '-'} ${r.radius} (${r.w}x${r.h})`).join('; ')}`)
    }
    if (v.contrast) {
      parts.push(`对比<4.5 ${v.contrast.map((c) => `"${c.text}" ${c.fg} on ${c.bg} = ${c.ratio}:1`).join('; ')}`)
    }
    if (v.errors) parts.push(v.errors.join('; '))
    console.error(`  - ${v.page} @${v.width}: ${parts.join(' | ')}`)
  }
  process.exit(1)
}
console.log(`\n[ui-audit] ${PAGES.length} 页 × ${WIDTHS.length} 断点：无横向溢出、无 pageerror、圆角 ≤8px、主按钮对比 ≥4.5:1`)
