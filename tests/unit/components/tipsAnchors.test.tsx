/**
 * Tips 稳定锚点与字段级封装契约。
 *
 * 目的：让「这个字段有悬停说明」可以被自动化断言 —— 每个 Tips 触发元素都
 * 输出稳定的 data-tip 锚点，浏览器门禁（scripts/tips-coverage.mjs）与单测
 * 都靠它判定覆盖率，而不是靠猜 class 名。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const translations: Record<string, string> = {
  'glossary.taskStatus': '任务状态：待办、进行中、待审核、已完成、阻塞、已取消。',
  'glossary.agent': 'AI Agent：接入平台的 AI 编程助手，按任务自动执行。',
}

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tc: (key: string) => translations[key] ?? key,
  }),
}))

import {
  Tips,
  FieldTips,
  ColumnTips,
  KeyTips,
  resolveTipsId,
} from '../../../src/components/common/Tips'

afterEach(() => {
  cleanup()
})

describe('Tips 稳定锚点（data-tip）', () => {
  it('显式 tipId 原样写到 data-tip', () => {
    const { container } = render(<Tips label="预算" tipId="budget.total" content="预算说明" />)
    const anchor = container.querySelector('[data-tip="budget.total"]')
    expect(anchor).toBeTruthy()
  })

  it('未给 tipId 时按 term 派生', () => {
    const { container } = render(<Tips label="状态" term="taskStatus" />)
    expect(container.querySelector('[data-tip="taskStatus"]')).toBeTruthy()
  })

  it('未给 tipId/term 时按字符串 label 派生', () => {
    const { container } = render(<Tips label="创建时间" content="任务创建时间" />)
    expect(container.querySelector('[data-tip="创建时间"]')).toBeTruthy()
  })

  it('resolveTipsId 优先级：tipId > term > label 字符串', () => {
    expect(resolveTipsId({ tipId: 'a', term: 'b', label: 'c' })).toBe('a')
    expect(resolveTipsId({ term: 'b', label: 'c' })).toBe('b')
    expect(resolveTipsId({ label: 'c' })).toBe('c')
    expect(resolveTipsId({ label: <span>jsx</span> })).toBeUndefined()
  })

  it('children 模式下包裹元素也带 data-tip 且可聚焦', () => {
    const { container } = render(
      <Tips children={<span>task-123-key</span>} tipId="task.key" content="任务唯一标识" />,
    )
    const wrapper = container.querySelector('[data-tip="task.key"]')
    expect(wrapper?.getAttribute('tabindex')).toBe('0')
  })

  it('有 term 时额外把术语键写到 data-tip-term，便于门禁区分术语与自定义文案', () => {
    const { container } = render(<Tips label="状态" term="taskStatus" />)
    const anchor = container.querySelector('[data-tip="taskStatus"]')
    expect(anchor?.getAttribute('data-tip-term')).toBe('taskStatus')
  })
})

describe('Tips 键盘可达', () => {
  it('focus 问号即可显示说明（不需要鼠标悬停）', async () => {
    render(<Tips label="任务状态" term="taskStatus" />)
    const icon = screen.getByRole('img', { name: '任务状态' })
    fireEvent.focus(icon)
    await waitFor(() => {
      expect(document.body.textContent).toContain('任务状态：待办、进行中、待审核、已完成、阻塞、已取消。')
    })
  })

  it('无 label/title 时 aria-label 回退为「查看说明」', () => {
    render(<Tips term="taskStatus" />)
    expect(screen.getByRole('img', { name: '查看说明' })).toBeTruthy()
  })
})

describe('说明缺失时的降级', () => {
  it('term 未命中术语表时仍渲染 label 文本（不吞字段名）', () => {
    const { container } = render(<ColumnTips label="未知字段" term="__noSuchTerm__" />)
    expect(screen.getByText('未知字段')).toBeTruthy()
    expect(container.querySelector('.ui-column-tips')).toBeTruthy()
  })

  it('无说明且无 children 时渲染 label，同样不吞字段名', () => {
    render(<Tips label="裸标签" />)
    expect(screen.getByText('裸标签')).toBeTruthy()
  })
})

describe('字段级封装', () => {
  it('FieldTips 渲染小号问号、带 ui-field-tips 包裹类与 data-tip', () => {
    const { container } = render(<FieldTips label="优先级" tipId="task.priority" content="优先级说明" />)
    expect(container.querySelector('.ui-field-tips [data-tip="task.priority"]')).toBeTruthy()
    expect(container.querySelector('.ui-tips__anchor--small')).toBeTruthy()
    expect(screen.getByText('优先级')).toBeTruthy()
  })

  it('FieldTips 支持术语表', async () => {
    render(<FieldTips label="状态" term="taskStatus" />)
    fireEvent.mouseEnter(screen.getByRole('img', { name: '状态' }))
    await waitFor(() => {
      expect(document.body.textContent).toContain('任务状态：待办、进行中、待审核、已完成、阻塞、已取消。')
    })
  })

  it('ColumnTips 渲染列头文本 + 问号，带 ui-column-tips 与 data-tip', () => {
    const { container } = render(<ColumnTips label="Agent" term="agent" />)
    expect(container.querySelector('.ui-column-tips [data-tip="agent"]')).toBeTruthy()
    expect(screen.getByText('Agent')).toBeTruthy()
  })

  it('KeyTips 包裹 key 文本本体，悬停即可显示说明', async () => {
    const { container } = render(<KeyTips tipId="agent.key" content="Agent 的调用凭证，只在创建时显示一次。">agk_xxx</KeyTips>)
    expect(container.querySelector('[data-tip="agent.key"]')).toBeTruthy()
    fireEvent.mouseEnter(screen.getByText('agk_xxx'))
    await waitFor(() => {
      expect(document.body.textContent).toContain('Agent 的调用凭证，只在创建时显示一次。')
    })
  })
})
