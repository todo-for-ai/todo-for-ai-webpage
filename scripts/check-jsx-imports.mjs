#!/usr/bin/env node
/**
 * 前端静态守卫：`.tsx` 里用到的 JSX 组件**必须**在本文件 import 或本地定义。
 *
 * 背景：TypeScript 对「JSX 里用了不存在的标识符」并不总能报错（同名类型/全局
 * 类型会掩盖），而运行时是 `ReferenceError: Tooltip is not defined`，且整棵
 * 组件树渲染为空——jsdom 测试里表现为「body 是空的」，极难定位。
 * 本脚本用正则做保守检查：只关心首字母大写的 JSX 开标签，排除本文件 import、
 * 本地 const/function/class 定义，以及 React 内置（Fragment）。
 *
 * 退出码：发现问题 exit 1。用法：node scripts/check-jsx-imports.mjs
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOTS = ['src']
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git'])

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const path = join(dir, name)
    const st = statSync(path)
    if (st.isDirectory()) walk(path, out)
    else if (name.endsWith('.tsx')) out.push(path)
  }
  return out
}

function collectImported(src) {
  const names = new Set()
  const re = /import\s+(?:type\s+)?(?:\*\s+as\s+(\w+)|([\w$]+)?\s*,?\s*\{([\s\S]*?)\}|([\w$]+))\s+from/g
  let m
  while ((m = re.exec(src))) {
    if (m[1]) names.add(m[1])
    if (m[2]) names.add(m[2])
    if (m[4]) names.add(m[4])
    if (m[3]) {
      for (const part of m[3].replace(/\/\/[^\n]*/g, '').split(',')) {
        const clean = part.trim().replace(/^type\s+/, '')
        if (!clean) continue
        const alias = clean.split(/\s+as\s+/).pop().trim()
        if (alias) names.add(alias)
      }
    }
  }
  return names
}

function collectLocal(src) {
  const names = new Set()
  // 解构自已有绑定（如 const { Title, Text } = Typography）
  const destructRe = /(?:const|let|var)\s+\{([^}]*)\}\s*=\s*(\w+)/g
  let dm
  while ((dm = destructRe.exec(src))) {
    for (const part of dm[1].split(',')) {
      const alias = part.trim().split(/[:=]/).pop().trim()
      if (alias && /^[A-Z]/.test(alias)) names.add(alias)
    }
  }
  const patterns = [
    /(?:const|let|var)\s+([A-Z][\w$]*)\s*(?::[^=]+)?=/g,
    /function\s+([A-Z][\w$]*)/g,
    /class\s+([A-Z][\w$]*)/g,
    /export\s+(?:const|function|class)\s+([A-Z][\w$]*)/g,
  ]
  for (const re of patterns) {
    let m
    while ((m = re.exec(src))) names.add(m[1])
  }
  return names
}

const IGNORED = new Set(['Fragment', 'Component'])
// React 类型名（React.ComponentType<P> 等）不是组件
// 单字母大写名（<P> / <T>）在 .tsx 里几乎都是泛型/类型参数，不是组件
const isTypeParam = (name) => name.length === 1

/**
 * 扫描 JSX 标签前先把块注释抹成空白（保留换行与字符位置）。
 * 组件用法文档常写 `*   <Tips ...><Button>创建</Button></Tips>` 这类示例，
 * 不剥离会被当成真实 JSX 报「未 import」，把门禁变成存量噪音。
 */
function stripBlockComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

const problems = []
for (const file of ROOTS.flatMap((r) => walk(r))) {
  const src = readFileSync(file, 'utf8')
  const imported = collectImported(src)
  const local = collectLocal(src)
  const tags = new Set()
  // 只看真实 JSX 开标签：前面是 ( { [ > = 逗号 或行首空白，且后面紧跟 ≥ / > / 空白 / 属性
  const tagRe = /(?:^|[\s(={[,;>])(<([A-Z][A-Za-z0-9_$]*)(?=[\s/>]))/gm
  const scannable = stripBlockComments(src)
  let m
  while ((m = tagRe.exec(scannable))) tags.add(m[2])
  for (const tag of tags) {
    if (IGNORED.has(tag) || isTypeParam(tag) || imported.has(tag) || local.has(tag)) continue
    problems.push(`${relative('.', file)} → <${tag}> 未 import / 未本地定义`)
  }
}

if (problems.length) {
  console.error(`❌ 发现 ${problems.length} 处 JSX 组件未导入：`)
  for (const p of problems.slice(0, 60)) console.error('  ' + p)
  process.exit(1)
}
console.log('✅ JSX 组件导入检查通过')
