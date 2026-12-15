/**
 * AIAssistant「先评估后拆」回归：
 * - 打开拆解弹窗时先请求复杂度评估，并把建议块数填进输入框；
 * - 评估失败不阻断拆分（用户仍可手动选块数）；
 * - 请求用 auth_token（登录态真实键），不是 'token'。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AITaskSplitButton } from '../../../src/components/AIAssistant'

const fetchMock = vi.fn()

beforeEach(() => {
  localStorage.setItem('auth_token', 'tok-test')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function jsonResponse(body: any) {
  return { ok: true, json: async () => body }
}

describe('AITaskSplitButton', () => {
  it('assesses before splitting and prefills the recommended count', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes('complexity-assessment')) {
        return jsonResponse({
          code: 200,
          data: {
            complexity_score: 8, recommended_subtasks: 4, should_split: true,
            estimated_hours: 16, reasoning: '跨系统且接口未定',
            risk_factors: ['接口未定'],
          },
        })
      }
      return jsonResponse({ code: 200, data: { total_subtasks: 2, subtasks: [] } })
    })

    render(<AITaskSplitButton taskId={42} />)
    fireEvent.click(screen.getByRole('button', { name: /AI 拆分任务/ }))
    await waitFor(() =>
      expect(screen.getByText('复杂度 8/10')).toBeTruthy())
    expect(screen.getByText('建议拆 4 个')).toBeTruthy()
    expect(screen.getByText('跨系统且接口未定')).toBeTruthy()
    expect(screen.getByText(/风险: 接口未定/)).toBeTruthy()

    // 评估请求带着 auth_token
    const assessCall = fetchMock.mock.calls.find(
      (c) => String(c[0]).includes('complexity-assessment'))
    expect(assessCall?.[1]?.headers?.Authorization).toBe('Bearer tok-test')
  })

  it('still lets the user split when assessment fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'))
    render(<AITaskSplitButton taskId={7} />)
    fireEvent.click(screen.getByRole('button', { name: /AI 拆分任务/ }))
    await waitFor(() => expect(screen.getByText('开始拆分')).toBeTruthy())
    expect(screen.queryByText(/复杂度评估/)).toBeNull()
  })
})
