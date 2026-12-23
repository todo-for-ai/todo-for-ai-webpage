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

import {
  Tips,
  TipsLabel,
  TipsTitle,
  TipsText,
  TipsList,
  TipsKeyValue,
  TipsCallout,
  TipsBadge,
  TipsCode,
  TipsDivider,
  TipsColumns,
  TipsLink,
} from '../../../src/components/common/Tips'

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

describe('Tips 富文本与自定义布局', () => {
  it('content 支持任意 ReactNode（加粗、斜体、着色文本）', async () => {
    render(
      <Tips
        label="富文本"
        content={
          <span>
            <strong>加粗说明</strong>
            <em>斜体说明</em>
            <span style={{ color: 'rgb(255, 77, 79)' }}>红色文本</span>
          </span>
        }
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '富文本' }))
    await waitFor(() => {
      expect(screen.getByText('加粗说明').tagName).toBe('STRONG')
    })
    expect(screen.getByText('斜体说明').tagName).toBe('EM')
    expect(screen.getByText('红色文本').style.color).toBe('rgb(255, 77, 79)')
  })

  it('overlay 支持传入自定义 React 组件并应用 tone', async () => {
    function CustomTip() {
      return (
        <div>
          <TipsTitle level={2} tone="success">团队协作说明</TipsTitle>
          <TipsText bold>默认加粗文本</TipsText>
          <TipsText italic color="rgb(22, 119, 255)">斜体蓝色文本</TipsText>
        </div>
      )
    }

    render(<Tips label="自定义" tone="warning" overlay={<CustomTip />} />)
    fireEvent.mouseEnter(screen.getByRole('img', { name: '自定义' }))
    await waitFor(() => {
      expect(screen.getByText('团队协作说明')).toBeTruthy()
    })
    const title = screen.getByText('团队协作说明').parentElement
    expect(title?.className).toContain('ui-tips-rich__title--2')
    expect(title?.className).toContain('ui-tips-tone--success')
    expect(screen.getByText('默认加粗文本').className).toContain('ui-tips-rich__text--bold')
    const italic = screen.getByText('斜体蓝色文本')
    expect(italic.className).toContain('ui-tips-rich__text--italic')
    expect(italic.style.color).toBe('rgb(22, 119, 255)')
    expect(document.querySelector('.ui-tips-overlay--warning')).toBeTruthy()
  })

  it('富文本基础组件可独立组合渲染', () => {
    render(
      <div>
        <TipsTitle level={1} tone="danger">风险标题</TipsTitle>
        <TipsText size="lg" underline code>代码文本</TipsText>
        <TipsList
          items={[
            { label: '要点 A', desc: '说明 A', tone: 'info' },
            '普通要点',
          ]}
        />
        <TipsKeyValue rows={[{ label: '字段', value: '值', tone: 'muted' }]} columns={2} />
        <TipsCallout tone="warning" title="注意">调用前请确认</TipsCallout>
        <TipsBadge tone="success">状态正常</TipsBadge>
        <TipsCode block>const a = 1</TipsCode>
        <TipsDivider label="更多" />
        <TipsColumns columns={2}>
          <span>左列</span>
          <span>右列</span>
        </TipsColumns>
        <TipsLink href="https://example.com/docs">查看文档</TipsLink>
      </div>,
    )
    const riskTitle = screen.getByText('风险标题').parentElement
    expect(riskTitle?.className).toContain('ui-tips-rich__title--1')
    expect(riskTitle?.className).toContain('ui-tips-tone--danger')
    const codeText = screen.getByText('代码文本')
    expect(codeText.className).toContain('ui-tips-rich__text--lg')
    expect(codeText.className).toContain('ui-tips-rich__text--underline')
    expect(codeText.className).toContain('ui-tips-rich__text--code')
    expect(screen.getByText('要点 A')).toBeTruthy()
    expect(screen.getByText('普通要点')).toBeTruthy()
    expect(screen.getByText('字段').className).toContain('ui-tips-tone--muted')
    expect(screen.getByText('调用前请确认')).toBeTruthy()
    expect(screen.getByText('状态正常').className).toContain('ui-tips-tone--success')
    expect(screen.getByText('const a = 1').className).toContain('ui-tips-rich__code-block')
    expect(screen.getByRole('separator')).toBeTruthy()
    expect(screen.getByText('左列').parentElement?.className).toContain('ui-tips-rich__columns--2')
    const link = screen.getByRole('link', { name: '查看文档' })
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })
})
