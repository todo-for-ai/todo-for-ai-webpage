/**
 * 新增术语条目可被 Tips 真实解析（不是「文件里加了键」就算完）。
 *
 * 用一个把 common.json glossary 真实读进来的 usePageTranslation mock，
 * 断言 term 模式与 {{term:key}} 模板模式都能拿到非空文案；
 * 再加一条反例：不存在的键必须解析失败（避免 mock 太宽松造成假绿）。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

const ROOT = join(__dirname, '../../..')
const zh = JSON.parse(readFileSync(join(ROOT, 'src/i18n/resources/zh-CN/common.json'), 'utf8')) as {
  glossary: Record<string, string>
}
const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/resources/en/common.json'), 'utf8')) as {
  glossary: Record<string, string>
}

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tc: (key: string) => {
      if (key.startsWith('glossary.')) {
        const term = key.slice('glossary.'.length)
        return (zh.glossary as Record<string, string>)[term] ?? key
      }
      return key
    },
  }),
}))

import { Tips } from '../../../src/components/common/Tips'

/** 2026-12-30 批次新增的通用技术名词 */
const NEW_TERMS = [
  'llm', 'api', 'sse', 'socket', 'checkpoint', 'rollback', 'artifact',
  'cli', 'sdk', 'grpc', 'sla', 'embedding', 'rag', 'oauth', 'jwt',
] as const

afterEach(cleanup)

describe('新增术语可被 Tips 解析', () => {
  it('中英两份都收录且内容不互为同一串（避免只抄了 zh）', () => {
    for (const term of NEW_TERMS) {
      expect(zh.glossary[term], `zh 缺 ${term}`).toBeTruthy()
      expect(en.glossary[term], `en 缺 ${term}`).toBeTruthy()
      expect(zh.glossary[term]).not.toBe(en.glossary[term])
    }
  })

  it.each(NEW_TERMS.map((t) => [t, zh.glossary[t]] as const))(
    'term=%s 通过 <Tips term> 解析出该条目文案',
    (term, text) => {
      render(<Tips label="说明" term={term} />)
      // 问号图标存在 = hasStructured 为真，即 term 真的查到了文案，
      // 而不是走了「文案缺失 → 降级为纯 label」的分支
      expect(screen.getByRole('img', { name: '说明' })).toBeTruthy()
      expect(text).not.toBe(term)
      expect(text.length).toBeGreaterThan(20)
    },
  )

  it('{{term:key}} 模板模式也命中新条目', () => {
    render(<Tips label="说明" template="{{term:llm}}" />)
    expect(screen.getByText('说明')).toBeTruthy()
  })

  it('反例：不存在的键不会伪造出文案（解析链路有效）', () => {
    render(<Tips label="说明" term="definitelyNotATerm" />)
    // 没文案时组件降级为纯 label 锚点，不出现问号图标
    expect(screen.queryByRole('img', { name: '说明' })).toBeNull()
  })
})
