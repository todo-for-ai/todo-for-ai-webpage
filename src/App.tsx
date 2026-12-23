import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { App as AntdApp } from 'antd'
import { AppLayout } from './components/Layout'
import { ThemeProvider } from './contexts/ThemeContext'
import { AuthGuard } from './components/AuthGuard'
import { tokenRefreshService } from './services/TokenRefreshService'
import { wsService } from './services/websocketService'
import { useAuthStore } from './stores/useAuthStore'
import PageTracker from './components/PageTracker'
import {
  Dashboard,
  CommandCenter,
  PersonalAgentPage,
  PersonalAgentChatPage,
  SiteFederationPage,
  DeploymentGuide,
  SystemMonitor,
  ClientSessions,
  Projects,
  Agents,
  Workflows,
  Organizations,
  OrganizationDetail,
  OrganizationRoles,
  ProjectDetail,
  CreateProject,
  TaskDetail,
  TaskLogs,
  CreateTask,
  Kanban,
  Notifications,
  Inbox,
  Settings,
  ContextRules,
  CreateContextRule,
  RuleMarketplace,
  MCPInstallation,
  APIDocumentation,
  CustomPrompts,
  VariableDocs,
  AgentsPage,
  AgentCreatePage,
  AgentDetailPage,
  AgentEditPage,
  StorageConfigPage,
  UserProfilePage
} from './pages'
import Login from './pages/Login'
import Profile from './pages/Profile'
import UserManagement from './pages/UserManagement'
import TermsOfService from './pages/TermsOfService'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TestTelegramGroup from './pages/TestTelegramGroup'
import CommandLineDemo from './pages/CommandLineDemo'
import Integrations from './pages/Integrations'
import ConsoleWorkspace from './pages/console/ConsoleWorkspace'

function App() {
  const { isAuthenticated } = useAuthStore()
  // 初始化token刷新服务
  useEffect(() => {
    const serviceStatus = tokenRefreshService.getStatus()

    if (isAuthenticated && !serviceStatus.isRunning) {
      console.log('[App] 启动token刷新服务')
      tokenRefreshService.start()
    } else if (!isAuthenticated && serviceStatus.isRunning) {
      console.log('[App] 停止token刷新服务')
      tokenRefreshService.stop()
    }

    // 清理函数 - 只在组件卸载时执行
    return () => {
      const currentStatus = tokenRefreshService.getStatus()
      if (currentStatus.isRunning) {
        tokenRefreshService.stop()
      }
    }
  }, [isAuthenticated])

  // Initialize WebSocket connection when authenticated
  useEffect(() => {
    const token = localStorage.getItem('auth_token') || localStorage.getItem('access_token')
    if (isAuthenticated && token && !wsService.connected) {
      wsService.connect(token)
    } else if (!isAuthenticated && wsService.connected) {
      wsService.disconnect()
    }
  }, [isAuthenticated])

  return (
    <AntdApp>
      <ThemeProvider options={{
        enablePersistence: true,
        defaultThemeId: 'default',
        followSystemDarkMode: true,
        storageKey: 'milkdown-theme-id'
      }}>
        <Router>
          <PageTracker />
          <Routes>
            {/* 根目录重定向 */}
            <Route path="/" element={<Navigate to="/todo-for-ai/pages" replace />} />

            {/* 公开页面 - 不需要认证 */}
            <Route path="/todo-for-ai/pages/login" element={<Login />} />
            <Route path="/todo-for-ai/pages/terms" element={<TermsOfService />} />
            <Route path="/todo-for-ai/pages/privacy" element={<PrivacyPolicy />} />
            <Route path="/todo-for-ai/pages/test-telegram" element={<TestTelegramGroup />} />

            {/* 全屏工作台（无管理侧边栏）- 需要认证 */}
            <Route path="/todo-for-ai/pages/console" element={
              <AuthGuard>
                <ConsoleWorkspace />
              </AuthGuard>
            } />

            {/* 主应用 - 需要认证 */}
            <Route path="/todo-for-ai/pages" element={
              <AuthGuard>
                <AppLayout />
              </AuthGuard>
            }>
              <Route index element={<Dashboard />} />
              <Route path="agent-collaboration" element={<Agents />} />
              <Route path="integrations" element={<Integrations />} />
              <Route path="workflows" element={<Workflows />} />
              <Route path="command-center" element={<CommandCenter />} />
              <Route path="personal-agent" element={<PersonalAgentPage />} />
              <Route path="personal-agent/chat" element={<PersonalAgentChatPage />} />
              <Route path="personal-agent/chat/:conversationId" element={<PersonalAgentChatPage />} />
              <Route path="site-federation" element={<SiteFederationPage />} />
              <Route path="projects" element={<Projects />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:organizationId" element={<OrganizationDetail />} />
              <Route path="organizations/:organizationId/roles" element={<OrganizationRoles />} />
              <Route path="projects/create" element={<CreateProject />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="projects/:id/edit" element={<CreateProject />} />
              <Route path="tasks/create" element={<CreateTask />} />
              <Route path="tasks/:id" element={<TaskDetail />} />
              <Route path="tasks/:id/logs" element={<TaskLogs />} />
              <Route path="tasks/:id/edit" element={<CreateTask />} />
              <Route path="kanban" element={<Kanban />} />
              <Route path="context-rules" element={<ContextRules />} />
              <Route path="context-rules/create" element={<CreateContextRule />} />
              <Route path="context-rules/:id/edit" element={<CreateContextRule />} />
              <Route path="rule-marketplace" element={<RuleMarketplace />} />
              <Route path="mcp-installation" element={<MCPInstallation />} />
              <Route path="api-documentation" element={<APIDocumentation />} />
              <Route path="command-line-demo" element={<CommandLineDemo />} />
              <Route path="agents" element={<AgentsPage />} />
              <Route path="client-sessions" element={<ClientSessions />} />
              <Route path="agents/create" element={<AgentCreatePage />} />
              <Route path="agents/storage-config/:workspaceId" element={<StorageConfigPage />} />
              <Route path="agents/:agentId/edit" element={<AgentEditPage />} />
              <Route path="agents/:agentId/:tabKey" element={<AgentDetailPage />} />
              <Route path="agents/:agentId" element={<AgentDetailPage />} />
              <Route path="users/:userId" element={<UserProfilePage />} />
              <Route path="custom-prompts" element={<CustomPrompts />}>
                <Route index element={<Navigate to="project-prompts" replace />} />
                <Route path="project-prompts" element={<CustomPrompts />} />
                <Route path="task-prompts" element={<CustomPrompts />} />
              </Route>
              <Route path="variable-docs" element={<VariableDocs />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="inbox" element={<Inbox />} />
              <Route path="settings" element={<Settings />} />
              <Route path="deployment-guide" element={
                <AuthGuard requireAdmin>
                  <DeploymentGuide />
                </AuthGuard>
              } />
              <Route path="system-monitor" element={
                <AuthGuard requireAdmin>
                  <SystemMonitor />
                </AuthGuard>
              } />
              <Route path="profile" element={<Profile />} />
              <Route path="user-management" element={<UserManagement />} />
            </Route>

            {/* 捕获所有未匹配的路由，重定向到首页 */}
            <Route path="*" element={<Navigate to="/todo-for-ai/pages" replace />} />
          </Routes>
        </Router>
      </ThemeProvider>
    </AntdApp>
  )
}

export default App
