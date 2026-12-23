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
  isTipsRenderer,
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

  it('render 支持直接传入自定义组件并接收上下文与 data', async () => {
    function CustomTip({ title, tone, data, content }: any) {
      return (
        <div>
          <TipsTitle level={2}>业务提示：{title}</TipsTitle>
          <TipsText>色调：{tone}</TipsText>
          <TipsText>计数：{data?.count}</TipsText>
          <TipsText>{content}</TipsText>
        </div>
      )
    }

    render(
      <Tips
        label="直接传组件"
        title="预算"
        term="agentStatus"
        tone="info"
        data={{ count: 3 }}
        render={CustomTip}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '预算' }))
    await waitFor(() => {
      expect(screen.getByText('业务提示：预算')).toBeTruthy()
    })
    expect(screen.getByText('色调：info')).toBeTruthy()
    expect(screen.getByText('计数：3')).toBeTruthy()
    expect(screen.getByText('Agent 当前是否在线以及是否正在执行任务。')).toBeTruthy()
  })

  it('overlay 支持直接传入组件对象与渲染函数', async () => {
    const OverlayComp = ({ label }: { label?: React.ReactNode }) => (
      <div>overlay 组件：{label}</div>
    )
    const { rerender } = render(
      <Tips label="组件 overlay" overlay={OverlayComp} />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '组件 overlay' }))
    await waitFor(() => {
      expect(screen.getByText('overlay 组件：组件 overlay')).toBeTruthy()
    })

    rerender(
      <Tips
        label="渲染函数"
        tone="success"
        overlay={(ctx) => <div>函数渲染：{ctx.tone}</div>}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '渲染函数' }))
    await waitFor(() => {
      expect(screen.getByText('函数渲染：success')).toBeTruthy()
    })
  })

  it('content 支持直接传入自定义组件，保留标题与结构化布局', async () => {
    const Body = ({ label }: { label?: React.ReactNode }) => (
      <em>正文组件：{label}</em>
    )
    render(<Tips label="正文" title="标题" content={Body} />)
    fireEvent.mouseEnter(screen.getByRole('img', { name: '标题' }))
    await waitFor(() => {
      expect(screen.getByText('正文组件：正文')).toBeTruthy()
    })
    expect(screen.getByText('标题')).toBeTruthy()
  })

  it('render 优先级高于 overlay，且 isTipsRenderer 能识别组件与普通节点', () => {
    function Comp() {
      return <span>comp</span>
    }
    expect(isTipsRenderer(Comp)).toBe(true)
    expect(isTipsRenderer(() => 'fn')).toBe(true)
    expect(isTipsRenderer(<Comp />)).toBe(false)
    expect(isTipsRenderer('text')).toBe(false)
    expect(isTipsRenderer({ $$typeof: Symbol.for('react.memo') } as unknown)).toBe(true)
    expect(isTipsRenderer({ $$typeof: Symbol.for('react.element') } as unknown)).toBe(false)
  })

  it('template 支持简写模板：标题、列表、提示块、行内格式与变量插值', async () => {
    render(
      <Tips
        label="模板提示"
        template={[
          '# 协作规则',
          '**默认策略**会按 *优先级* 调度 `worker`。',
          '- 规则 A：{{name}} 优先',
          '- 规则 B：[文档](https://example.com/docs)',
          '> [warning] 高风险操作需人工确认',
          '!! 禁止越权',
          '---',
        ].join('\n')}
        vars={{ name: '高优任务' }}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '模板提示' }))
    await waitFor(() => {
      expect(screen.getByText('协作规则')).toBeTruthy()
    })
    expect(screen.getByText('协作规则').parentElement?.className).toContain('ui-tips-rich__title--1')
    expect(screen.getByText('默认策略').tagName).toBe('STRONG')
    expect(screen.getByText('优先级').tagName).toBe('EM')
    expect(screen.getByText('worker').className).toContain('ui-tips-rich__code')
    expect(document.body.textContent).toContain('规则 A：高优任务 优先')
    const link = screen.getByRole('link', { name: '文档' })
    expect(link.getAttribute('href')).toBe('https://example.com/docs')
    expect(screen.getByText('高风险操作需人工确认').closest('.ui-tips-rich__callout')?.className).toContain('ui-tips-tone--warning')
    expect(screen.getByText('禁止越权').closest('.ui-tips-rich__callout')?.className).toContain('ui-tips-tone--danger')
    expect(screen.getByRole('separator')).toBeTruthy()
  })

  it('template 支持代码块与纯文本多行，且危险链接不会生成 a 标签', async () => {
    render(
      <Tips
        label="代码模板"
        template={[
          '第一行',
          '第二行',
          '```',
          'const a = 1',
          '```',
          '[点我](javascript:alert(1))',
        ].join('\n')}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '代码模板' }))
    await waitFor(() => {
      expect(screen.getByText('const a = 1').className).toContain('ui-tips-rich__code-block')
    })
    expect(screen.queryByRole('link')).toBeNull()
    expect(document.body.textContent).toContain('点我')
  })

  it('render / overlay 优先于 template', async () => {
    render(
      <Tips
        label="优先级"
        template="模板内容不显示"
        overlay={() => <span>overlay 内容</span>}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '优先级' }))
    await waitFor(() => {
      expect(screen.getByText('overlay 内容')).toBeTruthy()
    })
    expect(document.body.textContent).not.toContain('模板内容不显示')
  })

  it('template 支持 {{term:key}} 从术语表解析，并可与模板混排', async () => {
    render(
      <Tips
        label="术语模板"
        template="**状态说明**：{{term:agentStatus}}"
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '术语模板' }))
    await waitFor(() => {
      expect(document.body.textContent).toContain('Agent 当前是否在线以及是否正在执行任务。')
    })
    expect(screen.getByText('状态说明').tagName).toBe('STRONG')
  })

  it('template 中未知术语保留原始占位符，且 vars 可覆盖同名项', async () => {
    render(
      <Tips
        label="覆盖"
        template="{{term:agentStatus}} / {{term:unknownKey}}"
        vars={{ 'term:agentStatus': '自定义覆盖' }}
      />,
    )
    fireEvent.mouseEnter(screen.getByRole('img', { name: '覆盖' }))
    await waitFor(() => {
      expect(document.body.textContent).toContain('自定义覆盖 / {{term:unknownKey}}')
    })
  })
})
