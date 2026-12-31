/**
 * TermText —— 句子中间的术语自动挂问号（可读性迭代 2）。
 *
 * 契约：每个术语只标注首次出现；glossary 缺条时保持原文；
 * 渲染走项目自有 Tips（data-tip-term 锚点可用），门禁与探针都认这个锚点。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const translations: Record<string, string> = {
  'glossary.agent': 'AI Agent：接入平台的 AI 编程助手。',
  'glossary.mcp': 'MCP：AI 助手与外部工具通信的标准协议。',
}

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tc: (key: string) => translations[key] ?? key,
  }),
}))

import { TermText, splitTermText } from '../../../src/components/common/TermText'

afterEach(() => cleanup())

describe('splitTermText', () => {
  it('每个术语只标注首次出现，其余保持原文', () => {
    const parts = splitTermText('Agent 与 Agent 协作', [
      { display: 'Agent', key: 'agent', latin: true },
    ], (k) => k === 'agent')
    const marked = parts.filter((p) => p.key)
    expect(marked).toHaveLength(1)
    expect(parts.map((p) => p.text).join('')).toBe('Agent 与 Agent 协作')
  })

  it('glossary 缺条的术语保持原文，不产生空锚点', () => {
    const parts = splitTermText('用 OpenClaw 接入', [
      { display: 'OpenClaw', key: 'nope', latin: true },
    ], () => false)
    expect(parts).toEqual([{ text: '用 OpenClaw 接入' }])
  })

  it('长词优先匹配（API Token 不被 API 拆开）', () => {
    const terms = [
      { display: 'API Token', key: 'apiToken', latin: true },
      { display: 'API', key: 'api', latin: true },
    ]
    const parts = splitTermText('配置 API Token 即可', terms, (k) => k === 'apiToken' || k === 'api')
    expect(parts.find((p) => p.key)?.text).toBe('API Token')
    expect(parts.find((p) => p.key)?.key).toBe('apiToken')
  })
})

describe('TermText', () => {
  it('句子中间的 Agent/MCP 渲染成问号锚点并可悬停出现说明', async () => {
    const { container } = render(<TermText text="MCP 是 AI 助手与平台通信的标准协议，Agent 按文档接入。" />)
    const anchors = container.querySelectorAll('[data-tip]')
    expect(anchors).toHaveLength(2)
    const terms = [...container.querySelectorAll('[data-tip-term]')].map((el) => el.getAttribute('data-tip-term'))
    expect(terms).toEqual(['mcp', 'agent'])
    fireEvent.mouseEnter(container.querySelector('[data-tip-term="mcp"]')!)
    await waitFor(() => {
      expect(document.body.textContent).toContain('AI 助手与外部工具通信的标准协议')
    })
  })

  it('非字符串 text 原样渲染', () => {
    const { container } = render(<TermText text={<b>粗体说明</b>} />)
    expect(container.textContent).toBe('粗体说明')
    expect(container.querySelector('[data-tip]')).toBeNull()
  })

  it('only 白名单只标注指定术语', () => {
    const { container } = render(<TermText text="Agent 使用 MCP" only={['agent']} />)
    expect([...container.querySelectorAll('[data-tip-term]')].map((el) => el.getAttribute('data-tip-term'))).toEqual(['agent'])
  })

  it('disabled 时不标注', () => {
    const { container } = render(<TermText text="Agent 使用 MCP" disabled />)
    expect(container.querySelector('[data-tip]')).toBeNull()
  })
})
