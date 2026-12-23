import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  t: (key: string) => `zh:${key}`,
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    // 模拟真实 react-i18next：t 引用稳定，但 hook 返回值每次渲染都是新对象
    t: state.t,
    i18n: { language: 'zh-CN' },
    ready: true,
  }),
}))

import { usePageTranslation } from '../../../src/i18n/hooks/useTranslation'

describe('usePageTranslation', () => {
  beforeEach(() => {
    state.t = (key: string) => `zh:${key}`
  })

  it('tp 在同一 t 引用下跨渲染保持稳定，并随 t 更新', () => {
    const { result, rerender } = renderHook(() => usePageTranslation('dashboard'))
    const firstTp = result.current.tp
    expect(firstTp('title')).toBe('zh:title')

    rerender()
    expect(result.current.tp).toBe(firstTp)

    state.t = (key: string) => `en:${key}`
    rerender()
    expect(result.current.tp).not.toBe(firstTp)
    expect(result.current.tp('title')).toBe('en:title')
  })
})
