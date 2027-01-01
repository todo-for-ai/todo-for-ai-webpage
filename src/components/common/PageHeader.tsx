/**
 * PageHeader —— 全站统一页头：标题 + 一句话说明 + 右侧操作区。
 *
 * 背景（T4）：各页面此前有三种互不相同的页头写法——
 *   ① `<div className="page-header">` 裸标题 + 说明；
 *   ② `.page-header > .flex-between > 标题/操作` 的分栏版；
 *   ③ 只有 PageIntro 弹条、没有常驻标题（看板、指挥中心等）。
 * 结果是同一层级的信息在不同页面结构不同、说明条重复、窄屏下操作区挤压标题。
 *
 * 本组件把这三者收敛成同一结构，并把「页面级说明」的两种角色分清：
 *   - `summary`：常驻的一行作用说明，始终显示（降低新用户理解成本）；
 *   - `intro`  ：可折叠的引导弹条（内部就是 PageIntro，关闭状态按 storageKey 记忆），
 *               通过 `showIntro` 开关控制，**不要与 summary 说同一件事**。
 *
 * 窄屏约定：<768px 时右侧 actions 换行到标题下方（`.ui-page-header__actions`），
 * 由 CSS 统一切断，不再靠各页面零散的媒体查询。
 */
import type { ReactNode } from 'react'
import { Typography } from 'antd'
import { PageIntro } from './PageIntro'
import { TermText } from './TermText'
import './PageHeader.css'

const { Title, Paragraph } = Typography

export interface PageHeaderProps {
  /** 页面标题（H2），必填 */
  title: ReactNode
  /** 常驻的一句话作用说明；留空则不渲染 */
  summary?: ReactNode
  /** 右侧操作区（按钮、切换器等），窄屏自动换行 */
  actions?: ReactNode
  /** 可折叠引导条：给 storageKey 才会渲染 PageIntro */
  intro?: { storageKey: string; title: ReactNode; description: ReactNode }
  /** 是否展示 intro（默认 true）；页面想把引导条挪到别处时可显式关闭 */
  showIntro?: boolean
  /** 标题上方的小块（面包屑、返回按钮等） */
  above?: ReactNode
  /** 自定义类名，便于个别页面挂特定样式 */
  className?: string
}

export function PageHeader({
  title,
  summary,
  actions,
  intro,
  showIntro = true,
  above,
  className,
}: PageHeaderProps) {
  return (
    <header className={`ui-page-header${className ? ` ${className}` : ''}`}>
      {above ? <div className="ui-page-header__above">{above}</div> : null}
      {intro && showIntro ? (
        <PageIntro
          storageKey={intro.storageKey}
          title={typeof intro.title === 'string' ? <TermText text={intro.title} /> : intro.title}
          description={
            typeof intro.description === 'string' ? <TermText text={intro.description} /> : intro.description
          }
        />
      ) : null}
      <div className="ui-page-header__row">
        <div className="ui-page-header__titles">
          <Title level={2} className="page-title">
            {typeof title === 'string' ? <TermText text={title} /> : title}
          </Title>
          {summary ? (
            <Paragraph className="page-description">
              {typeof summary === 'string' ? <TermText text={summary} /> : summary}
            </Paragraph>
          ) : null}
        </div>
        {actions ? <div className="ui-page-header__actions">{actions}</div> : null}
      </div>
    </header>
  )
}

export default PageHeader
