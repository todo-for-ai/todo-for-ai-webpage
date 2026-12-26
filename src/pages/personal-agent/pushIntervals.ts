/** 推送间隔档位：关掉 / 每 15 / 30 / 60 分钟（验收要求的四档）。 */
export const INTERVAL_OPTIONS = [15, 30, 60] as const
export type IntervalOption = typeof INTERVAL_OPTIONS[number]
