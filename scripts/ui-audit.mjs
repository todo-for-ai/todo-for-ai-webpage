#!/usr/bin/env node
/**
 * UI 布局审计门禁（真实浏览器 / Chromium）
 *
 * 背景：vitest + jsdom 不做真实布局，`display`/`flex-wrap`/媒体查询全不生效，
 * 所以「390 宽下页头按钮组把页面撑到 1092px、表格撑到 1308px」这类横向溢出
 * 单测永远绿。这个脚本用真实 Chromium 逐页量 `document.documentElement.scrollWidth`，
 * 断言不超过视口宽（±1px 容忍滚动条取整误差）。
 *
 * 用法：
 *   node scripts/ui-audit.mjs                     # 1440 + 390 双宽全量审计
 *   node scripts/ui-audit.mjs --assert-mobile     # 只跑 390，溢出即以非 0 退出（门禁用）
 *   node scripts/ui-audit.mjs --assert-mobile --base=http://127.0.0.1:50131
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
    baseFlag ? baseFlag.slice('--base='.length) : null,
    process.env.UI_AUDIT_BASE_URL || null,
    'http://127.0.0.1:50131',
    'http://127.0.0.1:50111',
    'http://127.0.0.1:50121',
  ].filter(Boolean)
  const tried = []
  for (const base of candidates) {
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
        const overflow = m.docW > m.winW + TOLERANCE
        const line = `[ui-audit] ${overflow || errors.length ? 'FAIL' : 'ok  '} ${String(width).padEnd(4)} ${spec.name.padEnd(20)} docW=${m.docW} winW=${m.winW}`
        console.log(line + (breakers.length ? `  → ${breakers.map((b) => `${b.tag}.${b.cls || '-'} right=${b.right}`).join(' | ')}` : ''))
        if (overflow) {
          violations.push({ page: spec.name, path: spec.path, width, docW: m.docW, winW: m.winW, breakers })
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
    const detail = v.docW
      ? `docW=${v.docW} > winW=${v.winW}` + (v.breakers.length ? `（${v.breakers.map((b) => `${b.tag}.${b.cls || '-'}@${b.right}`).join(', ')}）` : '')
      : v.errors.join('; ')
    console.error(`  - ${v.page} @${v.width}: ${detail}`)
  }
  process.exit(1)
}
console.log(`\n[ui-audit] ${PAGES.length} 页 × ${WIDTHS.length} 断点：无横向溢出、无 pageerror`)
