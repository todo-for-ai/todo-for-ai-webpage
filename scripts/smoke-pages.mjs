/**
 * 页面级冒烟门禁（真实浏览器）
 *
 * CI 此前只跑 vitest/jsdom：整页组合根里的 TDZ 崩溃（如
 * `Cannot access 'inbox' before initialization`）会让页面白屏，而单测全绿。
 * 这个冒烟在真实 Chromium 里登录后逐页渲染，断言：
 *   - 页面没有抛 pageerror / 没有 React 崩溃日志；
 *   - 至少渲染出预期数量的 DOM 节点（不是空白壳）。
 *
 * 前置：后端可达且已能签发 guest 登录（默认走 vite dev 的 /todo-for-ai/api 代理）。
 * 环境变量：SMOKE_BASE_URL（默认 http://127.0.0.1:50121）。
 *
 * 运行：npm run smoke:pages
 */
import { chromium, expect } from '@playwright/test'

const BASE = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:50121'

/** 页面清单：路径 + 出现即说明渲染成功的选择器（不依赖数据，只依赖壳）。 */
const PAGES = [
  { name: 'dashboard', path: '/todo-for-ai/pages', ready: 'h1, .ant-card' },
  { name: 'agents', path: '/todo-for-ai/pages/agent-collaboration', ready: 'h1, .ant-card' },
  { name: 'workflows', path: '/todo-for-ai/pages/workflows', ready: 'h1, .ant-card' },
  { name: 'command-center', path: '/todo-for-ai/pages/command-center', ready: 'h1, .ant-card' },
  // 本地 Claude Code 会话看板：壳 + 会话列表/详情区（空态也应渲染）。
  { name: 'client-sessions', path: '/todo-for-ai/pages/client-sessions', ready: 'h1, .ant-card' },
  { name: 'personal-agent', path: '/todo-for-ai/pages/personal-agent', ready: 'h1, .ant-card' },
  // 助手对话页：会话列表壳 + 输入框。后端未配置模型时也应能渲染（回显模式）。
  { name: 'personal-agent-chat', path: '/todo-for-ai/pages/personal-agent/chat', ready: 'textarea' },
  { name: 'site-federation', path: '/todo-for-ai/pages/site-federation', ready: 'h1, .ant-card' },
  { name: 'console', path: '/todo-for-ai/pages/console', ready: 'body' },
  { name: 'notifications', path: '/todo-for-ai/pages/notifications', ready: '[data-testid="notifications-page"]' },
  { name: 'inbox', path: '/todo-for-ai/pages/inbox', ready: '[data-testid="inbox-page"]' },
  { name: 'projects', path: '/todo-for-ai/pages/projects', ready: 'h1, .ant-card' },
  { name: 'organizations', path: '/todo-for-ai/pages/organizations', ready: 'h1, .ant-card' },
  { name: 'kanban', path: '/todo-for-ai/pages/kanban', ready: 'body' },
]

async function guestToken(context) {
  const probe = await context.newPage()
  const resp = await probe.request.get(
    `${BASE}/todo-for-ai/api/v1/auth/login/guest`,
    { maxRedirects: 0 },
  )
  const location = resp.headers()['location'] || ''
  await probe.close()
  const match = location.match(/access_token=([^&]+)/)
  if (!match) throw new Error(`guest login failed: ${resp.status()} ${location.slice(0, 120)}`)
  return decodeURIComponent(match[1])
}

/** React 的崩溃日志会以 console.error 打出，但真正的白屏信号是 pageerror。 */
function crashLogger(page, sink) {
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (/Cannot access .* before initialization|The above error occurred in the/.test(text)) {
      sink.push(`console: ${text.slice(0, 300)}`)
    }
  })
}

const failures = []

/**
 * 浏览器可执行文件解析：优先 PLAYWRIGHT_BROWSERS_PATH 里已装的完整 chromium，
 * 避免为了跑冒烟逼所有人再下载一份（CI 里装了完整浏览器时同样命中）。
 */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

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
  return undefined  // 交回 Playwright 自己的解析
}

const browser = await chromium.launch({ executablePath: resolveChromium() })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })

try {
  const token = await guestToken(context)
  const page = await context.newPage()
  await page.goto(`${BASE}/todo-for-ai/pages/login`, { waitUntil: 'domcontentloaded' })
  await page.evaluate((t) => {
    localStorage.setItem('auth_token', t)
    localStorage.setItem('access_token', t)
  }, token)

  for (const spec of PAGES) {
    const sink = []
    crashLogger(page, sink)
    await page.goto(`${BASE}${spec.path}`, { waitUntil: 'domcontentloaded' })
    let nodes = 0
    try {
      await page.waitForSelector(spec.ready, { timeout: 20_000 })
      await page.waitForTimeout(2_500)
      nodes = await page.evaluate(() => document.body.querySelectorAll('*').length)
      if (nodes < 40) sink.push(`rendered only ${nodes} nodes (blank shell?)`)
    } catch (err) {
      // 壳都没渲染出来：白屏，记录为页面级失败并继续下一张
      sink.push(`not rendered: ${String(err.message || err).split('\n')[0].slice(0, 200)}`)
    }
    if (sink.length) failures.push({ page: spec.name, errors: sink })
    const status = sink.length ? 'FAIL' : 'ok'
    console.log(`[smoke] ${status.padEnd(4)} ${spec.name} (${nodes} nodes)`)
    await page.screenshot({ path: `/tmp/todo-for-ai-smoke-${spec.name}.png` })
  }
} finally {
  await context.close()
  await browser.close()
}

if (failures.length) {
  console.error(JSON.stringify(failures, null, 2))
  process.exit(1)
}
console.log(`[smoke] all ${PAGES.length} pages rendered without crash`)
expect(failures.length).toBe(0)
