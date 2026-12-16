/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Button, Dropdown, Layout, Menu, Typography } from 'antd'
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
      key: '/todo-for-ai/pages/projects',
      icon: <ProjectOutlined />,
      label: '项目',
    },
    {
      key: '/todo-for-ai/pages/agents',
      icon: <ApiOutlined />,
      label: 'Agent',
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

  // 一级菜单左侧 5 项；「更多」用下拉承接其余入口与 pinned 项目
  const hasMore = moreMenuItems.length > 0
  const moreActive = moreMenuItems.some(it => location.pathname.startsWith(it.key))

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
            color: 'var(--mario-green-dark, #00b96b)',
            fontSize: '18px',
            fontWeight: 600
          }}
        >
          Todo for AI
        </Title>
      </div>
      {/* 中：主菜单（窄屏可横向滚动） + 更多；三个区块同排、不重叠 */}
      <div
        className="nav-center"
        style={{
          display: 'flex',
          alignItems: 'center',
          flex: '1 1 auto',
          minWidth: 0,
        }}
      >
        <div className="nav-center-inner">
          {/* 主要菜单（5 个高频入口） */}
          <Menu
            mode="horizontal"
            selectedKeys={getSelectedKeys()}
            items={primaryMenuItems}
            onClick={handleMenuClick}
            style={{ border: 'none', background: 'transparent', minWidth: 'auto' }}
          />
          {hasMore && (
            <Dropdown
              menu={{
                items: moreMenuItems.map(it => ({ ...it, label: it.label })),
                onClick: ({ key }) => navigate(key),
              }}
              trigger={['click']}
            >
              <Button
                type="text"
                className="nav-more-button"
                style={{ color: moreActive ? 'var(--mario-green-dark)' : undefined, marginLeft: 4 }}
              >
                更多 <DownOutlined style={{ fontSize: 10 }} />
              </Button>
            </Dropdown>
          )}
        </div>
      </div>
      {/* GitHub 徽标：宽屏才显示（窄屏空间优先给菜单与用户区）。
          GitHubBadge 三角形变体自带内联 display:flex，直接给组件加
          display:none 的外层会失效，所以用包裹容器控制显隐。 */}
      <div className="nav-github-badge">
        <GitHubBadge />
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
                ? 'var(--mario-green-dark, #00b96b)'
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
              color: location.pathname === '/todo-for-ai/pages/api-documentation' ? '#00b96b' : '#666',
              fontWeight: location.pathname === '/todo-for-ai/pages/api-documentation' ? 500 : 400,
            }}
          >
            {tn('menu.apiDocs')}
          </LinkButton>
          */}
        </div>
        <UserAvatar onPinUpdate={reloadPinnedProjects} />
      </div>
    </Header>
  )
}
export default TopNavigation
