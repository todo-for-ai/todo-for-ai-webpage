import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import MemoryCard from '../../../src/pages/personal-agent/MemoryCard'
import type { PersonalAgentMemory } from '../../../src/api/personalAgent'

/**
 * 记忆人工编辑：卡片上点「编辑」就地把标题/正文/类型改掉，
 * PATCH 只带真正变了的字段（后端会把该条标记 human_edited 并重算去重键）。
 */

const memory: PersonalAgentMemory = {
  id: 7,
  kind: 'preference',
  title: '周报格式',
  content: '先给结论，再给风险',
  human_edited: false,
}

function memoryWith(overrides: Partial<PersonalAgentMemory>): PersonalAgentMemory {
  return { ...memory, ...overrides }
}

describe('MemoryCard 记忆编辑', () => {
  it('点编辑后表单预填当前值，只提交改动过的标题', async () => {
    const onEdit = vi.fn().mockResolvedValue({ memory: memoryWith({ title: '周报格式（改）', human_edited: true }) })
    render(
      <MemoryCard
        memories={[memory]}
        onAdd={vi.fn()}
        onForget={vi.fn()}
        onEdit={onEdit}
        onSearch={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByLabelText('编辑记忆 周报格式'))
    const titleInput = screen.getByPlaceholderText('标题') as HTMLInputElement
    expect(titleInput.value).toBe('周报格式')

    fireEvent.change(titleInput, { target: { value: '周报格式（改）' } })
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => expect(onEdit).toHaveBeenCalledTimes(1))
    expect(onEdit).toHaveBeenCalledWith(7, { title: '周报格式（改）' })
  })

  it('改正文时只提交 content', async () => {
    const onEdit = vi.fn().mockResolvedValue({ memory: memoryWith({ content: '先给结论' }) })
    render(
      <MemoryCard
        memories={[memory]}
        onAdd={vi.fn()}
        onForget={vi.fn()}
        onEdit={onEdit}
        onSearch={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByLabelText('编辑记忆 周报格式'))
    // antd 输入框不暴露 label，按初值定位编辑表单的正文框
    const textarea = screen.getAllByRole('textbox').find(
      (el) => (el as HTMLTextAreaElement).value === '先给结论，再给风险',
    ) as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: '先给结论' } })
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => expect(onEdit).toHaveBeenCalledTimes(1))
    expect(onEdit.mock.calls[0][1]).toEqual({ content: '先给结论' })
  })

  it('未改动任何字段时不发请求并回到列表', async () => {
    const onEdit = vi.fn()
    render(
      <MemoryCard
        memories={[memory]}
        onAdd={vi.fn()}
        onForget={vi.fn()}
        onEdit={onEdit}
        onSearch={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByLabelText('编辑记忆 周报格式'))
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))

    await waitFor(() => expect(onEdit).not.toHaveBeenCalled())
    expect(screen.getByText('先给结论，再给风险')).toBeTruthy()
  })

  it('取消编辑回到列表且不提交', async () => {
    const onEdit = vi.fn()
    render(
      <MemoryCard
        memories={[memory]}
        onAdd={vi.fn()}
        onForget={vi.fn()}
        onEdit={onEdit}
        onSearch={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByLabelText('编辑记忆 周报格式'))
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))

    expect(onEdit).not.toHaveBeenCalled()
    expect(screen.getByText('先给结论，再给风险')).toBeTruthy()
  })
})
