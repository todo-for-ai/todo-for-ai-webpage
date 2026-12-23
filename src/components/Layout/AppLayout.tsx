// import React from 'react' // React 18+ with JSX Transform doesn't need explicit React import
import { Layout } from 'antd'
import PaletteSwitcher from '../common/PaletteSwitcher'
import { Outlet } from 'react-router-dom'
import TopNavigation from './TopNavigation'
import { Footer } from '../Footer'
import WeChatGroup from '../WeChatGroup'
import TelegramGroup from '../TelegramGroup'
import '../../styles/mario-theme.css'

const { Content } = Layout

/**
 * 应用外壳。
 *
 * 高度契约：内容区**不**撑满视口，只由内容自然撑开；页脚紧随其后。
 * 之前用 flex:1 + min-height 撑满，短页面（如首页工作台）会在内容下方
 * 留出一大块纯色空区，看起来像页面没加载完。去掉后长页面照常由内容撑开，
 * 短页面页脚自然上移。
 */
const AppLayout = () => {
  return (
    <Layout className="app-layout" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 顶部导航栏 */}
      <TopNavigation />

      {/* 主要内容区域 */}
      <Content
        style={{
          marginTop: '64px', // 为固定的顶部导航栏留出空间
          padding: '10px 12px 20px',
          flex: '0 0 auto',
          background: 'var(--mario-sky, #5c94fc)',
        }}
      >
        <div style={{ background: 'transparent', padding: 0 }}>
          <Outlet />
        </div>
      </Content>

      <PaletteSwitcher />

      {/* 页脚（内容短时由 margin-top:auto 贴底，长时紧随内容） */}
      <Footer style={{ marginTop: 'auto' }} />

      {/* 微信群组件 - 悬浮在右下角 */}
      <WeChatGroup />

      {/* Telegram群组件 - 悬浮在右下角 */}
      <TelegramGroup />
    </Layout>
  )
}

export default AppLayout
