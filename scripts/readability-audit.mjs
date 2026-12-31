/**
 * 产品可读性审查的数据底座：页面清单 + 每页页面族（入口 + 同目录子组件）的 Tips 锚点数。
 *
 * 单一事实来源：
 *   - 页面族分组：scripts/page-families.json（覆盖率报告、审计文档、契约测试共读）
 *   - 术语标签位置 / 缺口：scripts/tips-coverage.mjs --json
 *   - 页面清单：src/pages/index.ts（桶文件）+ src/App.tsx（路由表），未登记的页面会报出来
 *
 *   node scripts/readability-audit.mjs           # 文本表格
 *   node scripts/readability-audit.mjs --json    # 机器可读（审计文档引用它）
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, resolve, relative, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const AS_JSON = process.argv.slice(2).includes('--json')
const SRC = join(ROOT, 'src')

const familiesCfg = JSON.parse(readFileSync(join(ROOT, 'scripts/page-families.json'), 'utf8'))
const familyPaths = {
  A: familiesCfg.families.A.paths,
  B: familiesCfg.families.B.paths,
}
const NOT_ENTRIES = new Set(familiesCfg.families.B.notPageEntries ?? [])

/** 相对 src/ 的路径属于哪一族（目录前缀优先） */
function familyOf(relSrcPath) {
  for (const [key, paths] of Object.entries(familyPaths)) {
    for (const p of paths) {
      const norm = p.endsWith('/') ? p : p
      if (norm.endsWith('/') ? relSrcPath.startsWith(norm) || relSrcPath === norm.slice(0, -1) : relSrcPath === norm) {
        return key
      }
    }
  }
  for (const p of NOT_ENTRIES) {
    if (relSrcPath.startsWith(p) || relSrcPath === p) return 'non-entry'
  }
  // 非 pages 下的共享组件/hook/api 等不参与页面分族，但仍在覆盖率扫描范围内
  if (!relSrcPath.startsWith('pages/')) return 'shared'
  return null
}

function resolveFile(spec) {
  const base = resolve(SRC, spec)
  for (const ext of ['.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts']) {
    if (existsSync(base + ext)) return base + ext
  }
  return null
}

// 1) 页面桶 + App.tsx 内直接导入 → 组件名到（相对 src/ 的）页面文件
const nameToFile = new Map()
const barrel = readFileSync(join(SRC, 'pages/index.ts'), 'utf8')
for (const m of barrel.matchAll(/export\s*\{\s*default\s+as\s+(\w+)\s*\}\s*from\s+'([^']+)'/g)) {
  const file = resolveFile(join('pages', m[2]))
  if (file) nameToFile.set(m[1], file.slice(SRC.length + 1))
}
const appSrc = readFileSync(join(SRC, 'App.tsx'), 'utf8')
for (const m of appSrc.matchAll(/import\s+(\w+)\s+from\s+'(\.\/pages[^']+)'/g)) {
  const file = resolveFile(m[2].replace(/^\.\//, ''))
  if (file) nameToFile.set(m[1], file.slice(SRC.length + 1))
}

// 2) 路由表
const routes = []
for (const m of appSrc.matchAll(/<Route\s+(?:path="([^"]*)"\s+element|index\s+element)=\{[^}]*?<(\w+)/g)) {
  const file = nameToFile.get(m[2])
  if (!file) continue
  routes.push({ path: m[1] ?? '(index)', component: m[2], file })
}

// 3) 页面族锚点数：入口 + 同目录直属组件 + 它自己 import 的本地组件（递归一层）
// TermText 是句子级术语标注，内部复用 Tips 并写出 data-tip 锚点，因此与 Tips 家族同等计数。
const ANCHOR_RE = /<(ColumnTips|FieldTips|KeyTips|Tips|HintIcon|TermText)\b|tipId=|data-tip=|template="\{\{term:/g
const anchorsIn = (relSrcPath) => {
  const abs = join(SRC, relSrcPath)
  return existsSync(abs) ? (readFileSync(abs, 'utf8').match(ANCHOR_RE) || []).length : 0
}

const LOCAL_IMPORT_RE = /from\s+'(\.\.?\/[^']+)'/g

function importsOf(relSrcPath) {
  const abs = join(SRC, relSrcPath)
  if (!existsSync(abs)) return []
  const src = readFileSync(abs, 'utf8')
  const out = []
  for (const m of src.matchAll(LOCAL_IMPORT_RE)) {
    // 相对入口文件所在目录解析（orig 版本用 relative(dirname) 会把 pages/ 前缀吃掉，落到 src/ 根外的错位路径）
    const spec = normalize(join(dirname(relSrcPath), m[1]).replace(/\.(tsx?|jsx?)$/, ''))
    const target = resolveFile(spec)
    if (target && target.startsWith(SRC)) out.push(target.slice(SRC.length + 1))
  }
  return out
}

function familyFilesOf(relSrcPath) {
  const abs = join(SRC, relSrcPath)
  const dir = dirname(abs)
  const files = new Set([relSrcPath])
  // 同目录直属组件（pages/dashboard、pages/agents、pages/console…）
  if (dir !== join(SRC, 'pages')) {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f)
      if (!statSync(p).isFile()) continue
      if (!/\.tsx$/.test(f) || /\.test\.tsx$/.test(f) || /stories/.test(f)) continue
      files.add(p.slice(SRC.length + 1))
    }
  }
  // 入口直接 import 的本地组件都计入；但「再取同目录直属组件」只对 pages/ 下的目录做
  // ——src/components 是被多页复用的共享件，展开整目录会让每个页面重复计入上百个文件。
  const direct = importsOf(relSrcPath)
  for (const d of direct) {
    files.add(d)
    if (!d.startsWith('pages/')) continue
    const dDir = dirname(join(SRC, d))
    if (dDir === join(SRC, 'pages')) continue
    for (const f of readdirSync(dDir)) {
      const p = join(dDir, f)
      if (!statSync(p).isFile() || !/\.tsx$/.test(f) || /\.test\.tsx$/.test(f)) continue
      files.add(p.slice(SRC.length + 1))
    }
  }
  return [...files]
}

const byPage = new Map()
for (const r of routes) {
  if (byPage.has(r.file)) continue
  const family = familyFilesOf(r.file)
  const anchors = family.reduce((a, f) => a + anchorsIn(f), 0)
  byPage.set(r.file, { anchors, subFiles: family.length - 1, family: familyOf(r.file) })
}

// 4) 覆盖率数字：复用 tips-coverage（单一事实来源）
const coverage = JSON.parse(
  execFileSync('node', [join(ROOT, 'scripts/tips-coverage.mjs'), '--json'], { encoding: 'utf8' }),
)

// 5) 分组覆盖审计：src 下所有 tsx/jsx（排除 i18n 与测试）必须落在某族或 non-entry
const allSrc = []
;(function walk(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    const st = statSync(p)
    if (st.isDirectory()) {
      if (e === 'node_modules' || e.startsWith('.')) continue
      if (e === 'i18n') continue
      walk(p)
    } else if (/\.(tsx|jsx)$/.test(e) && !/\.test\.(tsx|jsx)$/.test(e)) {
      allSrc.push(p.slice(SRC.length + 1))
    }
  }
})(SRC)
const ungrouped = allSrc.filter((f) => familyOf(f) === null)

const withTips = [...byPage.values()].filter((v) => v.anchors > 0)
const result = {
  scannedFiles: coverage.files,
  termLabelPositions: coverage.totalHits ?? coverage.hits,
  gaps: coverage.totalGaps ?? coverage.gaps,
  gapFiles: Object.keys(coverage.byFile).length,
  coverage: {
    literalHits: coverage.hits,
    i18nHits: coverage.i18nHits ?? 0,
    literalGaps: coverage.gaps,
    i18nGaps: coverage.i18nGaps ?? 0,
    totalHits: coverage.totalHits ?? coverage.hits,
    totalGaps: coverage.totalGaps ?? coverage.gaps,
  },
  families: {
    A: {
      name: familiesCfg.families.A.name,
      files: allSrc.filter((f) => familyOf(f) === 'A').length,
      anchors: allSrc.filter((f) => familyOf(f) === 'A').reduce((a, f) => a + anchorsIn(f), 0),
      gapFiles: Object.keys(coverage.byFile).filter((f) => familyOf(f) === 'A').length,
    },
    B: {
      name: familiesCfg.families.B.name,
      files: allSrc.filter((f) => familyOf(f) === 'B').length,
      anchors: allSrc.filter((f) => familyOf(f) === 'B').reduce((a, f) => a + anchorsIn(f), 0),
      gapFiles: Object.keys(coverage.byFile).filter((f) => familyOf(f) === 'B').length,
    },
    ungroupedFiles: ungrouped,
  },
  pages: {
    routes: routes.length,
    uniquePageFiles: byPage.size,
    withAnchors: withTips.length,
    withoutAnchors: byPage.size - withTips.length,
    anchorTotalOnPages: withTips.reduce((a, v) => a + v.anchors, 0),
    ranked: [...byPage]
      .sort((a, b) => b[1].anchors - a[1].anchors)
      .map(([file, v]) => ({ file, anchors: v.anchors, subFiles: v.subFiles, family: v.family })),
    zeroAnchorPages: [...byPage].filter(([, v]) => v.anchors === 0).map(([f, v]) => ({ file: f, family: v.family })),
  },
}

if (AS_JSON) {
  console.log(JSON.stringify(result, null, 2))
} else {
  const p = result.pages
  console.log(`扫描 ${result.scannedFiles} 个 tsx/jsx：术语标签位置 ${result.termLabelPositions} 处（字面量 ${result.coverage.literalHits} + 翻译表 ${result.coverage.i18nHits}），缺口 ${result.gaps} 处`)
  console.log(`页面族 A：${result.families.A.files} 个文件 / ${result.families.A.anchors} 个 Tips 锚点 / 缺口文件 ${result.families.A.gapFiles}`)
  console.log(`页面族 B：${result.families.B.files} 个文件 / ${result.families.B.anchors} 个 Tips 锚点 / 缺口文件 ${result.families.B.gapFiles}`)
  console.log(`未分组文件：${result.families.ungroupedFiles.length} 个`)
  for (const f of result.families.ungroupedFiles) console.log(`  ! ${f}`)
  console.log(`\n路由 ${p.routes} 条，去重页面入口 ${p.uniquePageFiles} 个；${p.withAnchors} 个页面族挂了锚点（共 ${p.anchorTotalOnPages} 个），${p.withoutAnchors} 个为零`)
  console.log('\n锚点最多的 20 个页面：')
  for (const { file, anchors, subFiles, family } of p.ranked.slice(0, 20)) {
    console.log(`  ${String(anchors).padStart(4)}  [${family ?? '-'}] ${file}${subFiles ? `（+${subFiles} 子组件）` : ''}`)
  }
}
