#!/usr/bin/env node
/**
 * scripts/tips-coverage.mjs 的自测。
 *
 * 两条独立断言：
 *   1. 真实仓库：脚本能跑、输出含「扫描 N 个 tsx/jsx 文件」，退出码是 0 或 1。
 *   2. fixture：把脚本复制进临时根目录，构造三个文件验证判定语义 ——
 *        Gap.tsx      无覆盖的 title: 'Agent'  → 必须报
 *        Covered.tsx  同列头带 <ColumnTips>    → 不报
 *        DocTitle.tsx document.title 赋值      → 不报（不是标签位置）
 *
 * 用法：node scripts/tips-coverage.selftest.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(HERE, 'tips-coverage.mjs')

let failed = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
  if (!ok) failed++
}

/** 跑脚本，返回 { code, out }，退出码 1 不抛 */
function run(file, cwd) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [file], { cwd, encoding: 'utf8' }) }
  } catch (e) {
    return { code: e.status ?? -1, out: e.stdout ?? '' }
  }
}

// ---- 1. 真实仓库可运行 ----
const real = run(SCRIPT, join(HERE, '..'))
check('真实 src 可扫描', /扫描 \d+ 个 tsx\/jsx 文件/.test(real.out), real.out.split('\n')[0])
check('真实仓库退出码合规', real.code === 0 || real.code === 1, `exit=${real.code}`)

// ---- 2. fixture 判定语义 ----
const dir = mkdtempSync(join(tmpdir(), 'tips-cov-'))
try {
  mkdirSync(join(dir, 'src/pages'), { recursive: true })
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'scripts/tips-coverage.mjs'), readFileSync(SCRIPT))

  writeFileSync(join(dir, 'src/pages/Gap.tsx'), [
    'export const C = [',
    "  { title: 'Agent', dataIndex: 'name' },",
    ']',
  ].join('\n'))

  writeFileSync(join(dir, 'src/pages/Covered.tsx'), [
    'export const C = [',
    '  {',
    "    title: 'Agent',",
    "    render: () => <ColumnTips term='agent'>x</ColumnTips>,",
    '  },',
    ']',
  ].join('\n'))

  writeFileSync(join(dir, 'src/pages/DocTitle.tsx'), [
    'const pageTitle = 1',
    'document.title = `${pageTitle} - Todo for AI`',
    "document.title = 'Todo for AI'",
  ].join('\n'))

  const fixture = run(join(dir, 'scripts/tips-coverage.mjs'), dir)
  check('缺口文件被报出', fixture.out.includes('src/pages/Gap.tsx'))
  check('已覆盖的列头不报', !fixture.out.includes('Covered.tsx'))
  check('document.title 不算标签位置', !fixture.out.includes('DocTitle.tsx'))
  check('有缺口时退出码为 1', fixture.code === 1, `exit=${fixture.code}`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log(failed ? `\n${failed} 项失败` : '\n全部通过')
process.exitCode = failed ? 1 : 0
