/**
 * 通知时间格式化。
 *
 * 后端 `to_dict()` 输出的是 naive UTC ISO 时间（不带 Z/偏移量），
 * `new Date('2026-...T10:00:00')` 在浏览器里会被当成**本地时间**，
 * 导致相对时间相差一个时区（东八区显示成 8 小时前）。这里显式补 Z。
 */
export function parseNotificationTime(value?: string | null): Date | null {
  if (!value) return null
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  const date = new Date(hasZone ? value : `${value}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatRelativeTime(value?: string | null, now: number = Date.now()): string {
  const date = parseNotificationTime(value)
  if (!date) return ''
  const diff = now - date.getTime()
  if (diff < 0) return '刚刚'
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`
  return date.toLocaleDateString()
}

export function formatNotificationTime(value?: string | null): string {
  const date = parseNotificationTime(value)
  return date ? date.toLocaleString() : ''
}
