#!/usr/bin/env node
/**
 * Tips 覆盖率门禁（静态扫描）
 *
 * 目的：技术名词出现在用户可见的界面文案（表格列头、表单项标签、区块标题）时，
 * 旁边必须有统一的问号 Tips（`data-tip` 锚点）。
 *
 * 判定口径（源码文本扫描，不引 AST 依赖，保证 CI 里零额外成本）：
 *   1. 术语表是**显式专有词**（见 TERMS），不从 glossary 键自动拆词 —— 拆词会把
 *      rate / step / member 这类泛词当成术语，产生大量误报。
 *   2. 只看三类「标签位置」：
 *        title: 'xxx' / title="xxx"      —— 表格列头、卡片标题
 *        label: 'xxx' / label="xxx"      —— 表单项标签
 *        <Tag>xxx</Tag> / <th>xxx</th>    —— 直接渲染给用户的短文案
 *      `document.title = ...`（前面是 `.`）不算标签位置，已用 lookbehind 排除。
 *   3. 同一行或上下 3 行内出现 <ColumnTips> / <FieldTips> / <KeyTips> / <Tips /
 *      data-tip= / <HintIcon 视为已覆盖。
 *   4. **i18n 标签位置**：`title: tc('key')` / `label={tp('key')}` 这类值来自翻译表的
 *      标签，源码里看不到文案。脚本按 `src/i18n/resources/zh-CN` 把 key 解析成中文再
 *      做术语匹配（只看 zh-CN：英文文案里 api/token 这类小写词会大量误报）。
 *      解析不到的 key 不判缺口（避免翻译表缺键时误伤）。
 *   5. 豁免：行级 `// tips-coverage-ignore: 原因`；文件级见 ALLOW_FILES
 *      （i18n 资源是术语定义本体，测试文件不是用户可见界面）。模板字符串
 *      （含 `${...}`）不当作文案判定，避免动态拼接误报。
 *
 * 用法：
 *   node scripts/tips-coverage.mjs             # 文本报告
 *   node scripts/tips-coverage.mjs --json      # 机器可读（hits/gaps + i18nHits/i18nGaps）
 *   node scripts/tips-coverage.mjs --baseline  # 只打印汇总数字
 *
 * 退出码：0 = 无缺口；1 = 有缺口（CI 门禁）。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
const SRC = join(ROOT, 'src')

const args = process.argv.slice(2)
const AS_JSON = args.includes('--json')
const BASELINE_ONLY = args.includes('--baseline')

if (!existsSync(SRC)) {
  console.error(`源码目录不存在：${SRC}`)
  process.exit(1)
}

/** 显式术语表：[显示名, 匹配正则]。英文大小写敏感 —— 小写 api/agent 多出现在代码里。 */
const TERMS = [
  ['Agent', /\bAgents?\b/],
  ['MCP', /\bMCP\b/],
  ['LLM', /\bLLMs?\b/],
  ['AI', /\bAI\b/],
  ['API', /\bAPI\b/],
  ['Token', /\bTokens?\b/],
  ['Worktree', /\bworktrees?\b/i],
  ['Sandbox', /\bsandbox(es)?\b/i],
  ['Lease', /\bleases?\b/i],
  ['Attempt', /\battempts?\b/i],
  ['Autonomy', /\bautonomy\b/i],
  ['DoD', /\bDoD\b|完成定义/],
  ['Budget', /\bbudgets?\b/i],
  ['Runner', /\brunners?\b/i],
  ['PR', /\bPRs?\b|pull request/i],
  ['Trigger', /\btriggers?\b/i],
  ['Orchestration', /\borchestrat(or|ion|ors)\b/i],
  ['Kanban', /\bkanban\b/i],
  ['Webhook', /\bwebhook(s)?\b/i],
  ['SSE', /\bSSE\b/],
  ['Socket', /\bWebSocket\b/],
  ['Heartbeat', /\bheartbeats?\b/i],
  ['Checkpoint', /\bcheckpoints?\b/i],
  ['Rollback', /\brollbacks?\b/i],
  ['Artifact', /\bartifact(s)?\b/i],
  ['Workspace', /\bworkspace(s)?\b/i],
  ['Session', /\bsession(s)?\b/i],
  ['Skill', /\bskills?\b/i],
  ['Secret', /\bsecrets?\b/i],
  ['Prompt', /\bprompts?\b/i],
  ['Context Rule', /\bcontext rules?\b/i],
  ['Rule Marketplace', /\brule marketplace\b/i],
  ['Co-Author', /\bco-?author(s)?\b/i],
  ['Cron', /\bcron\b/i],
  ['CLI', /\bCLI\b/],
  ['SDK', /\bSDK\b/],
  ['gRPC', /\bgRPC\b/],
  ['Endpoint', /\bendpoints?\b/i],
  ['SLA', /\bSLA\b/],
  ['Embedding', /\bembedding(s)?\b/i],
  ['RAG', /\bRAG\b/],
  ['OAuth', /\bOAuth\b/],
  ['JWT', /\bJWT\b/],
  ['智能体', /智能体/],
  ['沙箱', /沙箱/],
  ['租约', /租约/],
  ['编排', /编排/],
  ['触发', /触发(器)?/],
  ['预算', /预算/],
  ['审批队列', /审批队列/],
  ['审计', /审计(日志|事件|记录)?/],
  ['工作树', /工作树/],
  ['自治', /自治(等级)?/],
  ['执行器', /执行器/],
  ['上下文规则', /上下文规则/],
  ['规则市场', /规则市场/],
  ['密钥', /密钥/],
  ['协同作者', /协同作者/],
  ['看板', /看板/],
  ['心跳', /心跳/],
  ['检查点', /检查点/],
  ['回滚', /回滚/],
]

/** 文件级豁免：不是「读者需要解释的技术名词」出现位置 */
const ALLOW_FILES = [
  // i18n 资源：术语定义本体，无需再挂 Tips
  'src/i18n/',
  // 测试文件不是用户可见界面
  '*.test.tsx',
  '*.test.ts',
]

const relOf = (file) => relative(ROOT, file)

function isAllowed(file) {
  const r = relOf(file)
  return ALLOW_FILES.some((p) => {
    if (p.endsWith('/')) return r.startsWith(p)
    if (p.startsWith('*')) return r.endsWith(p.slice(1))
    return r === p
  })
}

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    const st = statSync(p)
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry.startsWith('.')) continue
      out.push(...walk(p))
    } else if (/\.(tsx|jsx)$/.test(entry)) {
      out.push(p)
    }
  }
  return out
}

// 已覆盖标记：
//   - Tips 家族（ColumnTips/FieldTips/KeyTips/Tips）与 data-tip 锚点
//   - <HintIcon>
//   - antd Form.Item 的 tooltip= 与 <Tooltip>：它们本身就是一段解释文案，
//     不是「只报术语名却没有说明」的标签
const COVER_RE = [
  /<ColumnTips/, /<FieldTips/, /<KeyTips/, /<Tips\b/, /data-tip=/, /dataTip=/,
  /<HintIcon\b/, /tooltip=/, /<Tooltip\b/,
]

function windowCovered(lines, idx, radius = 3) {
  const lo = Math.max(0, idx - radius)
  const hi = Math.min(lines.length - 1, idx + radius)
  for (let i = lo; i <= hi; i++) if (COVER_RE.some((re) => re.test(lines[i]))) return true
  return false
}

/**
 * 属性标签位置。lookbehind 排除 `document.title =` 这类前置 `.`/标识符的写法，
 * 避免把 document.title 赋值当成标题文案。
 */
const ATTR_RE = /(?<![.\w])(?:title|label)\s*(?::|=)\s*['"]([^'"]*)['"]/g

/** 文本节点：<Tag>智能体</Tag> / <th>MCP</th> */
const TAG_RE = /<(Tag|th|strong|b)>\s*([^<]*?)\s*<\/\1>/g

function matchTerms(text) {
  const hits = []
  for (const [name, re] of TERMS) if (re.test(text)) hits.push(name)
  return hits
}

function isCommentLine(line) {
  const t = line.trim()
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('{/*')
}

const files = walk(SRC).filter((f) => !isAllowed(f))
const gaps = []
let hits = 0

// ---- 1) 字面量标签位置 ----
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (isCommentLine(line) || line.includes('tips-coverage-ignore')) continue

    const offenders = []
    for (const re of [ATTR_RE, TAG_RE]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(line)) !== null) {
        const text = (m[2] ?? m[1] ?? '').trim()
        if (!text || text.includes('${') || text.includes('{')) continue // 模板拼接不当作文案判定
        const terms = matchTerms(text)
        if (!terms.length) continue
        hits++
        if (windowCovered(lines, i)) continue
        offenders.push({ text, terms })
      }
    }
    for (const o of offenders) gaps.push({ file: relOf(file), line: i + 1, text: o.text, terms: o.terms })
  }
}

/**
 * i18n 标签位置：值来自翻译表的标签（源码里看不到文案，只看 zh-CN）。
 *   title: tc('apiTokenManager.table.token')   → common.json 的 apiTokenManager.table.token
 *   label: {tp('table.columns.type')}          → 页面命名空间的 table.columns.type
 * 解析不到的 key 直接跳过（不计 hits，也不报缺口）。
 */
const I18N_LOOKUP_RE = /(?<![.\w])(?:title|label)\s*(?::|=)\s*\{?[\w?]*?\b(?:tc|tp)\s*\(\s*['"]([^'"]+)['"]/g

/** 递归展开 zh-CN 全部 json 资源：key 路径 → 中文文案（同名 key 取首个） */
function loadZhMessages() {
  const RES = join(SRC, 'i18n/resources/zh-CN')
  const map = new Map()
  if (!existsSync(RES)) return map
  const flatten = (obj, prefix) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, `${prefix}${k}.`)
      else if (typeof v === 'string') {
        const full = `${prefix}${k}`
        if (!map.has(full)) map.set(full, v)
      }
    }
  }
  for (const f of walkJson(RES)) {
    try { flatten(JSON.parse(readFileSync(f, 'utf8')), '') } catch { /* 坏 json 跳过 */ }
  }
  return map
}
function walkJson(dir) {
  const out = []
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) out.push(...walkJson(p))
    else if (e.endsWith('.json')) out.push(p)
  }
  return out
}

const zhMessages = loadZhMessages()

/**
 * 翻译表文案是不是「标签」（表格列头、表单字段名这类短名词短语），而不是整句文案。
 * 整句（「确定要删除这个 Token 吗？」「未找到 Agent」）不要求挂问号 —— 句子里已经
 * 说清了它是什么，再挂 Tips 只是噪音。判定：≤ 12 字、无句读、不以问号结尾。
 */
const SENTENCE_PUNCT_RE = /[？?。！!，,、；;：:…「」《》()（）]/
function looksLikeLabel(zh) {
  const t = zh.trim()
  return t.length > 0 && t.length <= 12 && !SENTENCE_PUNCT_RE.test(t)
}
const i18nFiles = []
const i18nGaps = []
let i18nHits = 0

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (isCommentLine(line) || line.includes('tips-coverage-ignore')) continue
    I18N_LOOKUP_RE.lastIndex = 0
    let m
    while ((m = I18N_LOOKUP_RE.exec(line)) !== null) {
      const key = m[1]
      const zh = zhMessages.get(key)
      if (!zh || !looksLikeLabel(zh)) continue
      const terms = matchTerms(zh)
      if (!terms.length) continue
      i18nHits++
      i18nFiles.push({ file: relOf(file), line: i + 1, key, zh: zh.slice(0, 48), terms })
      if (windowCovered(lines, i)) continue
      i18nGaps.push({ file: relOf(file), line: i + 1, key, zh: zh.slice(0, 48), terms })
    }
  }
}

const byFile = new Map()
for (const g of [...gaps, ...i18nGaps]) {
  const cur = byFile.get(g.file) || { count: 0, terms: new Set(), samples: [] }
  cur.count++
  for (const t of g.terms) cur.terms.add(t)
  if (cur.samples.length < 2) cur.samples.push(`L${g.line} ${g.text ? g.text.slice(0, 32) : `${g.key} → ${g.zh.slice(0, 24)}`}`)
  byFile.set(g.file, cur)
}
const totalGaps = gaps.length + i18nGaps.length
const totalHits = hits + i18nHits

const allTerms = [...new Set([...gaps, ...i18nGaps].flatMap((g) => g.terms))].sort()

if (AS_JSON) {
  console.log(JSON.stringify({
    files: files.length,
    hits,
    gaps: gaps.length,
    terms: allTerms,
    gapList: gaps,
    i18nHits,
    i18nGaps: i18nGaps.length,
    i18nGapList: i18nGaps,
    totalHits,
    totalGaps,
    byFile: Object.fromEntries(
      [...byFile].map(([f, v]) => [f, { count: v.count, terms: [...v.terms], samples: v.samples }]),
    ),
  }, null, 2))
} else {
  console.log(`扫描 ${files.length} 个 tsx/jsx 文件（已排除 i18n 资源与测试），术语标签位置 ${hits} 处`)
  console.log(`  其中字面量标签 ${hits} 处、翻译表标签 ${i18nHits} 处（按 zh-CN 文案解析）`)
  console.log(totalGaps
    ? `缺 Tips 的共 ${totalGaps} 处（字面量 ${gaps.length} + 翻译表 ${i18nGaps.length}），涉及 ${byFile.size} 个文件、${allTerms.length} 个术语：${allTerms.join(' ')}`
    : '所有术语标签位置都有 Tips 覆盖')
  if (!BASELINE_ONLY && totalGaps) {
    const top = [...byFile.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 20)
    console.log('\n缺口最多的 20 个文件（样本）：')
    for (const [f, v] of top) console.log(`  ${String(v.count).padStart(4)}  ${f}  ${v.samples.join(' | ')}`)
  }
}

process.exitCode = totalGaps ? 1 : 0
