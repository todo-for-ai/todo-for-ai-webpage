/**
 * AI 接入页回归（MCPInstallation 的 Claude Code / Codex 标签页）：
 * - 生成的配置走 env，不把令牌放进命令行参数（会出现在 ps 里）；
 * - API 地址取当前站点 origin + /todo-for-ai/api/v1；
 * - 默认 standard 工具集。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MCPInstallation from '../../../src/pages/MCPInstallation'

vi.mock('../../../src/i18n/hooks/useTranslation', () => ({
  usePageTranslation: () => ({
    tp: (k: string) => k,
    tc: (k: string) => k,
  }),
}))

beforeEach(() => {
  localStorage.clear()
})

describe('MCPInstallation clients tab', () => {
  it('offers a Claude Code config that uses env, not --api-token', async () => {
    render(<MemoryRouter><MCPInstallation /></MemoryRouter>)

    // 切到 Claude Code / Codex 标签页
    fireEvent.click(screen.getByRole('tab', { name: /Claude Code \/ Codex/ }))
    await waitFor(() => expect(screen.getByText(/把 Claude Code/)).toBeTruthy())

    const tokenInput = screen.getByPlaceholderText(/粘贴你的/)
    fireEvent.change(tokenInput, { target: { value: 'todo4ai-secret-token' } })

    const pre = document.querySelector('pre')
    expect(pre?.textContent || '').toContain('TODO_API_TOKEN=todo4ai-secret-token')
    expect(pre?.textContent || '').toContain('/todo-for-ai/api/v1')
    expect(pre?.textContent || '').toContain('TODO_MCP_TOOLSET=standard')
    // 关键：绝不能出现 --api-token（会泄露到 ps）
    expect(pre?.textContent || '').not.toContain('--api-token')
  })
})
