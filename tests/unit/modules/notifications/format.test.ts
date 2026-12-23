import { describe, expect, it } from 'vitest'
import {
  formatNotificationTime,
  formatRelativeTime,
  parseNotificationTime,
} from '../../../../src/modules/notifications/format'

describe('notification format helpers', () => {
  it('treats backend naive UTC timestamps as UTC', () => {
    const date = parseNotificationTime('2026-12-20T10:00:00')
    expect(date?.toISOString()).toBe('2026-12-20T10:00:00.000Z')
  })

  it('keeps explicit timezone offsets untouched', () => {
    expect(parseNotificationTime('2026-12-20T18:00:00+08:00')?.toISOString())
      .toBe('2026-12-20T10:00:00.000Z')
    expect(parseNotificationTime('2026-12-20T10:00:00Z')?.toISOString())
      .toBe('2026-12-20T10:00:00.000Z')
  })

  it('returns null for empty or invalid input', () => {
    expect(parseNotificationTime('')).toBeNull()
    expect(parseNotificationTime(null)).toBeNull()
    expect(parseNotificationTime('not-a-date')).toBeNull()
  })

  it('formats relative time buckets', () => {
    const base = Date.parse('2026-12-20T10:10:00Z')
    expect(formatRelativeTime('2026-12-20T10:09:40', base)).toBe('刚刚')
    expect(formatRelativeTime('2026-12-20T10:05:00', base)).toBe('5 分钟前')
    expect(formatRelativeTime('2026-12-20T08:10:00', base)).toBe('2 小时前')
    expect(formatRelativeTime('2026-12-18T10:10:00', base)).toBe('2 天前')
    expect(formatRelativeTime('bad-value', base)).toBe('')
  })

  it('formats absolute notification time and tolerates invalid values', () => {
    expect(formatNotificationTime('2026-12-20T10:00:00')).toBe(
      new Date('2026-12-20T10:00:00Z').toLocaleString(),
    )
    expect(formatNotificationTime(null)).toBe('')
  })
})
