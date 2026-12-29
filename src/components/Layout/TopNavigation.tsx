/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Layout, Menu, Typography } from 'antd'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import {
  DashboardOutlined,
  ProjectOutlined,
  AppstoreOutlined,
  ApiOutlined,
  ApartmentOutlined,
  PushpinOutlined,
  ControlOutlined,
  CloudServerOutlined,
  CloudSyncOutlined,
  CodeOutlined,
  RobotOutlined,
  MessageOutlined,
  MailOutlined,
  DesktopOutlined,
  DownOutlined
} from '@ant-design/icons'
import { UserAvatar } from '../UserProfile'
import NotificationBell from '../NotificationBell'
import { LinkButton } from '../SmartLink'
import { GitHubBadge } from '../GitHubBadge'
import { pinsApi, type UserProjectPin, type ProjectTaskCount } from '../../api/pins'
import { tasksApi } from '../../api/tasks'
import { useTranslation } from '../../i18n/hooks/useTranslation'
import { useAuthStore } from '../../stores/useAuthStore'
import { apiClient } from '../../api'
import './TopNavigation.css'
import { ColumnTips } from '../common'
const { Header } = Layout
const { Title } = Typography
const TopNavigation: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [pinnedProjects, setPinnedProjects] = useState<UserProjectPin[]>([])
  const [currentTaskProjectId, setCurrentTaskProjectId] = useState<number | null>(null)
  const [taskCounts, setTaskCounts] = useState<ProjectTaskCount[]>([])
  const { tn } = useTranslation()
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  // 管理员专属菜单门控：部署未完成才显示「部署引导」，装完只留「系统监控」
  const user = useAuthStore(state => state.user)
  const isAdmin = (user as any)?.role === 'admin'
  const [setupComplete, setSetupComplete] = useState<boolean | null>(null)
  useEffect(() => {
    if (!isAdmin) {
      setSetupComplete(null)
      return
    }
    let cancelled = false
    apiClient.get('/system/setup-state')
      .then((data: any) => {
        if (!cancelled) setSetupComplete(Boolean(data?.complete))
      })
      .catch(() => {
        if (!cancelled) setSetupComplete(null)
      })
    return () => {
      cancelled = true
    }
  }, [isAdmin])
  const loadTaskCounts = useCallback(async () => {
    try {
      const response = await pinsApi.getPinnedProjectsTaskCounts()
      const data = response
      if (data && data.task_counts) {
        setTaskCounts(data.task_counts)
      } else {
        setTaskCounts([])
      }
    } catch (error) {
      console.error('Failed to load task counts:', error)
      setTaskCounts([])
    }
  }, [])
  const loadPinnedProjects = useCallback(async () => {
    try {
      console.log('开始加载Pin项目...')
      const response = await pinsApi.getUserPins()
      console.log('Pin API Response:', response)
      console.log('Response type:', typeof response)
      console.log('Response keys:', response ? Object.keys(response) : 'null')
      const data = response
      if (data && data.pins) {
        console.log('Pin projects:', data.pins)
        data.pins.forEach((pin, index) => {
          console.log(`Pin ${index}:`, pin)
          console.log(`Pin ${index} project:`, pin.project)
        })
        const sortedPins = data.pins.sort((a: any, b: any) => (a.pin_order || 0) - (b.pin_order || 0))
        setPinnedProjects(sortedPins)
        if (sortedPins.length > 0) {
          loadTaskCounts()
        } else {
          setTaskCounts([])
        }
      } else {
        console.log('No pins found or invalid response')
        setPinnedProjects([])
        setTaskCounts([])
      }
    } catch (error) {
      console.error('Failed to load pinned projects:', error)
      setPinnedProjects([])
      setTaskCounts([])
    }
  }, [loadTaskCounts])
  useEffect(() => {
    loadPinnedProjects()
    const handlePinUpdate = () => {
      loadPinnedProjects()
    }
    window.addEventListener('pinUpdated', handlePinUpdate)
    return () => {
      window.removeEventListener('pinUpdated', handlePinUpdate)
    }
  }, [loadPinnedProjects])
  useEffect(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
      pollingIntervalRef.current = null
    }
    if (pinnedProjects.length > 0) {
      loadTaskCounts()
      pollingIntervalRef.current = setInterval(() => {
        loadTaskCounts()
      }, 10000)
    }
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }, [pinnedProjects.length, loadTaskCounts])
  const getProjectTaskCount = (projectId: number): number => {
    const taskCount = taskCounts.find(tc => tc.project_id === projectId)
    return taskCount?.pending_tasks || 0
  }
  // 导航层级：先给 5 个高频入口，其余收进「更多」分组。
  // 之前 9 项平铺 + 中英文混杂（Agents / Workflows / 个人代理 / 站点联邦），
  // 用户很难建立「平台是干什么的」心智；分组后一级菜单只保留动作路径。
  const primaryMenuItems = [
    {
      key: '/todo-for-ai/pages',
      icon: <DashboardOutlined />,
      label: '首页',
    },
    {
      key: '/todo-for-ai/pages/personal-agent/chat',
      icon: <MessageOutlined />,
      label: '助手',
    },
    {
      key: '/todo-for-ai/pages/inbox',
      icon: <MailOutlined />,
      label: '站内信',
    },
    {
      key: '/todo-for-ai/pages/projects',
      icon: <ProjectOutlined />,
      label: '项目',
    },
    {
      key: '/todo-for-ai/pages/agents',
      icon: <ApiOutlined />,
      label: <ColumnTips label="Agent" term="agent" />,
    },
    {
      key: '/todo-for-ai/pages/client-sessions',
      icon: <DesktopOutlined />,
      label: <ColumnTips label="会话看板" term="kanban" />,
    },
    {
      key: '/todo-for-ai/pages/workflows',
      icon: <ApartmentOutlined />,
      label: '工作流',
    },
    {
      key: '/todo-for-ai/pages/command-center',
      icon: <ControlOutlined />,
      label: '指挥中心',
    },
  ]

  const moreMenuItems = [
    {
      key: '/todo-for-ai/pages/personal-agent',
      icon: <RobotOutlined />,
      label: '个人代理',
    },
    {
      key: '/todo-for-ai/pages/site-federation',
      icon: <CloudSyncOutlined />,
      label: '站点联邦',
    },
    {
      key: '/todo-for-ai/pages/console',
      icon: <CodeOutlined />,
      label: '工作台',
    },
    {
      key: '/todo-for-ai/pages/integrations',
      icon: <AppstoreOutlined />,
      label: '集成中心',
    },
    ...(isAdmin && setupComplete === false
      ? [
          {
            key: '/todo-for-ai/pages/deployment-guide',
            icon: <CloudServerOutlined />,
            label: '部署引导'
          }
        ]
      : []),
    ...pinnedProjects.map(pin => {
      const projectId = pin.project?.id || pin.project_id
      const taskCount = getProjectTaskCount(projectId)
      const projectColor = pin.project?.color || 'var(--mario-blue)'
      return {
        key: `/todo-for-ai/pages/projects/${projectId}`,
        icon: <PushpinOutlined style={{ color: projectColor }} />,
        label: (
          <span style={{ position: 'relative', display: 'inline-block', lineHeight: '1.2' }}>
            {pin.project?.name || tn('menu.pinnedProject', { projectId: pin.project_id })}
            {taskCount > 0 && (
              <span
                style={{
                  position: 'absolute', top: '-4px', left: '100%',
                  transform: 'translateX(2px)',
                  backgroundColor: projectColor, color: '#fff',
                  fontSize: '10px', minWidth: '16px', height: '16px', lineHeight: '16px',
                  borderRadius: '8px', padding: '0 4px',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 'bold',
                }}
              >
                {taskCount}
              </span>
            )}
          </span>
        ),
      }
    }),
  ]

  // 一级菜单 5 项 + 其余入口 + pinned 项目全部交给 antd 菜单，
  // 宽度不够时由菜单自身把放不下的项收进溢出子菜单（「⋯」），
  // 不再出现「更多」按钮被右侧裁掉一半、或「指挥中心」被切半的情况。
  const menuItems = [...primaryMenuItems, ...moreMenuItems]

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key)
  }
  useEffect(() => {
    const detectTaskProjectId = async () => {
      const pathname = location.pathname
      const taskDetailMatch = pathname.match(/^\/todo-for-ai\/pages\/tasks\/(\d+)$/)
      const taskEditMatch = pathname.match(/^\/todo-for-ai\/pages\/tasks\/(\d+)\/edit$/)
      const taskCreateMatch = pathname.match(/^\/todo-for-ai\/pages\/tasks\/create$/)
      if (taskDetailMatch || taskEditMatch) {
        const taskId = parseInt(taskDetailMatch?.[1] || taskEditMatch?.[1] || '0', 10)
        if (taskId) {
          try {
            const response = await tasksApi.getTask(taskId)
            if (response && (response as any).project_id) {
              setCurrentTaskProjectId((response as any).project_id)
            } else {
              setCurrentTaskProjectId(null)
            }
          } catch (error) {
            console.error('Failed to get task project ID:', error)
            setCurrentTaskProjectId(null)
          }
        }
      } else if (taskCreateMatch) {
        const projectIdParam = searchParams.get('project_id')
        if (projectIdParam) {
          setCurrentTaskProjectId(parseInt(projectIdParam, 10))
        } else {
          setCurrentTaskProjectId(null)
        }
      } else {
        setCurrentTaskProjectId(null)
      }
    }
    detectTaskProjectId()
  }, [location.pathname, searchParams])
  const getSelectedKeys = () => {
    if (currentTaskProjectId) {
      const pinnedProject = pinnedProjects.find(pin =>
        pin.project_id === currentTaskProjectId || pin.project?.id === currentTaskProjectId
      )
      if (pinnedProject) {
        return [`/todo-for-ai/pages/projects/${currentTaskProjectId}`]
      }
    }
    return [location.pathname]
  }
  const reloadPinnedProjects = useCallback(async () => {
    await loadPinnedProjects()
  }, [loadPinnedProjects])
  return (
    <Header
      className="top-navigation"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        padding: '0 24px',
        // 背景/描边取皮肤变量：白底写死会让深色皮肤下导航与内容区脱节
        background: 'var(--mario-white, #fff)',
        color: 'var(--mario-black, #1f2430)',
        borderBottom: '1px solid color-mix(in srgb, var(--mario-black, #1f2430) 12%, transparent)',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        height: '64px',
      }}
    >
      {/* 左：Logo（普通 flex 子项，随窗口收窄） */}
      <div
        className="logo-section"
        onClick={() => navigate('/todo-for-ai/pages')}
      >
        <img
          src="/todo-for-ai-logo.png"
          alt="Todo for AI Logo"
          style={{
            width: '48px',
            height: '48px',
            objectFit: 'cover'
          }}
        />
        <Title
          level={4}
          style={{
            margin: 0,
            color: 'var(--mario-green-dark, var(--mario-green, #349439))',
            fontSize: '18px',
            fontWeight: 600
          }}
        >
          Todo for AI
        </Title>
      </div>
      {/* 中：主菜单。拥有横向弹性宽度；放不下的项由 antd 菜单收进「⋯」子菜单 */}
      <div
        className="nav-center"
        style={{
          display: 'flex',
          alignItems: 'center',
          flex: '1 1 auto',
          minWidth: 0,
        }}
      >
        <Menu
          mode="horizontal"
          selectedKeys={getSelectedKeys()}
          items={menuItems}
          onClick={handleMenuClick}
          overflowedIndicator={<DownOutlined style={{ fontSize: 12 }} />}
          style={{ border: 'none', background: 'transparent', minWidth: 0, flex: '1 1 auto' }}
        />
      </div>
      {/* 右：通知 + AI 接入 + 用户区（普通 flex 子项，不压菜单） */}
      <div
        className="header-user-section"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0px', // 消除间距，使文档链接紧贴用户头像
        }}
      >
        {/* 通知 + 文档链接 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <NotificationBell />
          <LinkButton
            to="/todo-for-ai/pages/mcp-installation"
            type="text"
            icon={<AppstoreOutlined />}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: location.pathname === '/todo-for-ai/pages/mcp-installation'
                ? 'var(--mario-green-dark, var(--mario-green, #349439))'
                : 'var(--mario-black, #666)',
              fontWeight: location.pathname === '/todo-for-ai/pages/mcp-installation' ? 500 : 400,
            }}
          >
            {tn('menu.mcpDocs')}
          </LinkButton>
          {/*
            HTTP API文档菜单 - 暂时隐藏
            注意：这只是暂时将这个功能下线，以后还会再上线的
            当需要重新启用时，取消下面代码的注释即可
          */}
          {/*
          <LinkButton
            to="/todo-for-ai/pages/api-documentation"
            type="text"
            icon={<ApiOutlined />}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: location.pathname === '/todo-for-ai/pages/api-documentation' ? 'var(--mario-green, #349439)' : '#666',
              fontWeight: location.pathname === '/todo-for-ai/pages/api-documentation' ? 500 : 400,
            }}
          >
            {tn('menu.apiDocs')}
          </LinkButton>
          */}
        </div>
        <UserAvatar onPinUpdate={reloadPinnedProjects} />
      </div>
      {/* GitHub 徽标：压在头像右侧、紧贴视口右边缘。
          之前放在头像左侧，用户找不到入口也挤占了菜单空间；
          现在是导航的收尾元素，用负外边距抵消 Header 的右 padding，
          让三角形直接贴边（窄屏由媒体查询隐藏）。 */}
      <div className="nav-github-badge">
        <GitHubBadge />
      </div>
    </Header>
  )
}
export default TopNavigation
