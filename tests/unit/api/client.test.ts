import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiClient } from '../../../src/api/client'

describe('ApiClient 原始文本响应', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('getText 返回响应原文而不是解析 JSON', async () => {
    localStorage.setItem('auth_token', 'test-token')
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => 'severity,agent\nhigh,\n',
    }))
    vi.stubGlobal('fetch', fetchMock)

    const client = new ApiClient({ baseURL: '/todo-for-ai/api/v1', timeout: 1000 })
    const csv = await client.getText('/agents/security/events/export?format=csv')

    expect(csv).toBe('severity,agent\nhigh,\n')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/todo-for-ai/api/v1/agents/security/events/export?format=csv')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-token')
  })

  it('get 仍按标准响应结构解包 data', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ code: 0, data: { agents: 3 }, message: 'ok' }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const client = new ApiClient({ baseURL: '/todo-for-ai/api/v1', timeout: 1000 })
    await expect(client.get('/agents/security/events/by-agent')).resolves.toEqual({ agents: 3 })
  })
})
