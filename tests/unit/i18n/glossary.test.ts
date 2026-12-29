/**
 * 术语表（glossary）契约测试。
 *
 * 术语表是「全站字段说明」的单一文案来源（Tips 的 term / {{term:key}} 都从
 * common.json 的 glossary 段解析），因此必须满足：
 *   1. 中英两份键集合完全一致（任何语言都不会出现「有键无文案」的空白提示）；
 *   2. 条目足够覆盖全站领域（任务/项目/看板/通知/组织/工作流/指挥中心/助手/会话/监控）；
 *   3. 源码里所有 {{term:key}} 引用都能解析到条目；
 *   4. 文案格式统一：讲清「是什么 + 对你意味着什么」，不含占位符残留。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '../../..')
const locales = {
  'zh-CN': JSON.parse(readFileSync(join(ROOT, 'src/i18n/resources/zh-CN/common.json'), 'utf8')) as {
    glossary: Record<string, string>
  },
  en: JSON.parse(readFileSync(join(ROOT, 'src/i18n/resources/en/common.json'), 'utf8')) as {
    glossary: Record<string, string>
  },
}

/** 必须覆盖的领域键（每个领域至少一个术语，防止内容被整体删空） */
const DOMAIN_KEYS = [
  // 任务
  'taskStatus', 'taskPriority', 'assignee', 'taskDueDate',
  // 项目
  'project', 'projectStatus', 'label',
  // 看板
  'kanban', 'kanbanColumn',
  // 站内信 / 通知
  'inboxThread', 'notification', 'notificationLevel',
  // 组织 / 权限
  'organization', 'role', 'member', 'permission',
  // 工作流
  'workflow', 'workflowStep', 'workflowRun', 'workflowTemplate',
  // 指挥中心 / 治理
  'commandCenter', 'agentCommandCenter', 'governanceRule', 'sandboxViolation',
  // 个人助手
  'memoryEntry', 'personaPreset', 'attachment', 'conversationRead',
  // 会话看板 / 客户端
  'agentSession', 'sessionCapacity', 'agentClientKind', 'agentHeartbeat',
  // 系统监控 / 部署
  'systemHealth', 'monitorMetric', 'deploymentStage',
] as const

function collectTsxFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (name === 'node_modules' || name === '.git' || name === 'dist' || name === '.worktrees') continue
    if (statSync(full).isDirectory()) collectTsxFiles(full, out)
    else if (/\.(tsx|ts)$/.test(name)) out.push(full)
  }
  return out
}

describe('术语表 glossary', () => {
  it('中英键集合完全一致', () => {
    const zhKeys = Object.keys(locales['zh-CN'].glossary).sort()
    const enKeys = Object.keys(locales.en.glossary).sort()
    expect(zhKeys).toEqual(enKeys)
  })

  it('条目数 ≥ 100，覆盖全站领域', () => {
    expect(Object.keys(locales['zh-CN'].glossary).length).toBeGreaterThanOrEqual(100)
    for (const key of DOMAIN_KEYS) {
      expect(locales['zh-CN'].glossary[key], `zh 缺少领域术语 ${key}`).toBeTruthy()
      expect(locales.en.glossary[key], `en 缺少领域术语 ${key}`).toBeTruthy()
    }
  })

  it('所有条目非空、无占位符残留、无未替换的模板变量', () => {
    for (const [loc, data] of Object.entries(locales)) {
      for (const [key, value] of Object.entries(data.glossary)) {
        const text = String(value).trim()
        expect(text.length, `${loc}.${key} 为空`).toBeGreaterThan(0)
        // 只拦「术语插值未替换」；业务场景里的 {{task.title}} 这类示例是允许的
        expect(text, `${loc}.${key} 含未替换的术语插值`).not.toContain('{{term:')
        expect(text, `${loc}.${key} 是占位值`).not.toMatch(/^[Tt][Oo][Dd][Oo]$|^TODO$|^xxx$/)
      }
    }
  })

  it('源码中所有 {{term:key}} 引用都能解析到术语条目', () => {
    const files = collectTsxFiles(join(ROOT, 'src'))
    // 注释/文档里的示例（{{term:...}}）不算真实引用；只看可执行的字符串字面量。
    const refPattern = /\{\{term:([\w.-]+)\}\}/g
    const missing: string[] = []
    const seen = new Set<string>()
    for (const file of files) {
      // Tips.tsx / TipsTemplate.tsx 的系统提示里含说明性示例，跳过其示例字符串
      if (file.endsWith('common/Tips.tsx') || file.endsWith('common/TipsTemplate.tsx')) continue
      const text = readFileSync(file, 'utf8')
      let m: RegExpExecArray | null
      while ((m = refPattern.exec(text)) !== null) {
        seen.add(m[1])
        if (!locales['zh-CN'].glossary[m[1]]) missing.push(`${file}: ${m[1]}`)
      }
    }
    expect(missing, `这些 {{term:key}} 引用没有对应 glossary 条目:\n${missing.join('\n')}`).toEqual([])
    expect(seen.size).toBeGreaterThan(0)
    // 引用的键也必须存在于 en，避免英文界面回退成键名
    for (const key of seen) {
      expect(locales.en.glossary[key], `en 缺少被引用的术语 ${key}`).toBeTruthy()
    }
  })
})
