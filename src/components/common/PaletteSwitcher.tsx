/**
 * PaletteSwitcher —— 像素皮肤切换器（右下角悬浮，分组选择面板）
 *
 * 40+ 内置皮肤按风格分组（定义见 src/theme/palettes.ts 单一事实源）。
 * 切换时三层生效：1. 即时应用 CSS 变量；2. localStorage（未登录/下次
 * 首屏快路径）；3. PUT /user-settings（到人级别持久化，登录后跨设备
 * 跟随；失败静默降级为仅本地）。挂载时拉取服务端皮肤：与本地不一致时
 * 以服务端为准（跨设备真值）。任何登录用户都可换自己的皮肤（非管理员专属）。
 */
import { useEffect, useState } from 'react'
import { Popover, Tooltip } from 'antd'
import { BgColorsOutlined } from '@ant-design/icons'
import { apiClient } from '../../api'
import {
  DEFAULT_PALETTE_ID,
  PALETTES,
  PALETTE_GROUPS,
  applyPalette,
  applySavedPalette,
  getPalette,
  readSavedPaletteId,
  savePaletteId,
} from '../../theme/palettes'

// 兼容既有导入（Login 等公开页从这里取 applySavedPalette）
export { applySavedPalette }

const SWATCH_SIZE = 20

export function PaletteSwitcher() {
  const [current, setCurrent] = useState<string>(() => readSavedPaletteId())
  const [open, setOpen] = useState(false)

  // 首屏先应用本地选择（避免闪烁），随后以服务端持久化值校准（跨设备真值）
  useEffect(() => {
    applyPalette(current)
    let cancelled = false
    apiClient
      .get('/user-settings')
      .then((resp: any) => {
        // apiClient 已解包后端标准结构，data 本体或再包一层 data 都兼容
        const rawTheme = resp?.theme || resp?.data?.theme
        if (cancelled || !rawTheme) return
        // 「谁是真相」：本机用户**主动选过**就以本机为准。
        // 之前无条件以服务端为准，导致：本机换成深色后一刷新，又被服务端旧的
        // 默认值覆盖回浅色（用户体感是「选的皮肤存不住」）。
        // 旧默认值 sky 迁移为 super-mario，与服务端取值保持同一迁移口径。
        const normalized = rawTheme === 'sky' ? DEFAULT_PALETTE_ID : rawTheme
        const localChoice = readSavedPaletteId()
        const hasLocalChoice = localChoice !== DEFAULT_PALETTE_ID
        if (!hasLocalChoice) {
          // 本机从未选过：跟随服务端（跨设备同步）
          applyPalette(normalized)
          savePaletteId(normalized)
          setCurrent(normalized)
        } else if (localChoice !== normalized) {
          // 本机有明确选择：以本机为准，并把服务端拉齐，避免下次再冲突
          applyPalette(localChoice)
          setCurrent(localChoice)
          apiClient.put('/user-settings', { theme: localChoice }).catch(() => {})
        }
      })
      .catch(() => {
        // 未登录/接口失败：保持本地选择
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const select = (id: string) => {
    setCurrent(id)
    applyPalette(id)
    savePaletteId(id)
    // 到人级别持久化；未登录或失败时静默降级为仅本地
    apiClient.put('/user-settings', { theme: id }).catch(() => {})
  }

  const active = getPalette(current)

  const panel = (
    <div
      style={{
        width: 264,
        maxHeight: 340,
        overflowY: 'auto',
        padding: '10px 10px 8px',
        background: '#1f1f1f',
        border: '2px solid #000',
        boxShadow: '3px 3px 0 #000',
      }}
    >
      {PALETTE_GROUPS.map((group) => {
        const items = PALETTES.filter((p) => p.group === group)
        if (!items.length) return null
        return (
          <div key={group} style={{ marginBottom: 8 }}>
            <div
              style={{
                color: '#ffe28a',
                fontSize: 12,
                marginBottom: 4,
                letterSpacing: 1,
              }}
            >
              {group}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {items.map((p) => (
                <Tooltip key={p.id} title={p.name}>
                  <button
                    aria-label={p.name}
                    onClick={() => select(p.id)}
                    style={{
                      width: SWATCH_SIZE,
                      height: SWATCH_SIZE,
                      cursor: 'pointer',
                      background: p.swatch,
                      border:
                        current === p.id
                          ? '2px solid #ffe28a'
                          : '2px solid #555',
                      padding: 0,
                    }}
                  />
                </Tooltip>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )

  return (
    <Popover
      content={panel}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="topLeft"
      styles={{ body: { padding: 0, background: 'transparent', border: 'none' } }}
    >
      <div
        className="palette-switcher-trigger"
        style={{
          // 自身锚定到左下角：此前依赖被放进 fixed 全宽容器，容器消失后
          // 这个触发器退回文档流，变成页脚上方一条横贯整页的黑条
          position: 'fixed',
          left: 12,
          // 浮层统一让出页脚：页脚高度由 --px-footer-reserve 声明，
          // 触发器坐在页脚上边缘之上的 14px 处，任何视口都不会压住版权行
          bottom: 'calc(var(--px-footer-reserve, 64px) + 14px)',
          zIndex: 900,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 8px',
          background: '#1f1f1f',
          border: '2px solid #000',
          boxShadow: '2px 2px 0 #000',
          cursor: 'pointer',
        }}
        title="像素皮肤"
      >
        <BgColorsOutlined style={{ color: '#ffe28a', fontSize: 13 }} />
        <span
          aria-label={`当前皮肤：${active.name}`}
          style={{
            width: SWATCH_SIZE - 4,
            height: SWATCH_SIZE - 4,
            display: 'inline-block',
            background: active.swatch,
            border: '1px solid #ffe28a',
          }}
        />
      </div>
    </Popover>
  )
}

export default PaletteSwitcher
