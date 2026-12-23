import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const translations: Record<string, string> = {
  'glossary.agentStatus': 'Agent 当前是否在线以及是否正在执行任务。',
}

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tc: (key: string) => translations[key] ?? key,
  }),
}))

import { Tips, TipsLabel } from '../../../src/components/common/Tips'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Tips', () => {
  it('渲染文本标签与问号图标', () => {
    render(<Tips label="在线状态" content="说明文本" />)
    expect(screen.getByText('在线状态')).toBeTruthy()
    expect(screen.getByRole('img', { name: '在线状态' })).toBeTruthy()
  })

  it('按 term 从 glossary 解析说明并支持悬停显示', async () => {
    render(<Tips label="Agent 状态" term="agentStatus" />)
    const icon = screen.getByRole('img', { name: 'Agent 状态' })
    fireEvent.mouseEnter(icon)
    await waitFor(() => {
      expect(document.body.textContent).toContain('Agent 当前是否在线以及是否正在执行任务。')
    })
  })

  it('提供 children 时包裹触发元素且不额外渲染问号', () => {
    render(
      <Tips content="按钮说明">
        <button type="button">创建</button>
      </Tips>,
    )
    expect(screen.getByRole('button', { name: '创建' })).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('TipsLabel 等同于 label + term', () => {
    render(<TipsLabel label="在线状态" term="agentStatus" size="small" />)
    expect(screen.getByText('在线状态')).toBeTruthy()
    expect(screen.getByRole('img', { name: '在线状态' })).toBeTruthy()
  })

  it('disabled 时不包装 Tooltip', () => {
    render(<Tips label="说明" content="不应出现的内容" disabled />)
    fireEvent.mouseEnter(screen.getByRole('img', { name: '说明' }))
    expect(document.body.textContent).not.toContain('不应出现的内容')
  })
})
