import React, { useState, useEffect } from 'react'
import { Card, Tabs, Space } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { ProjectPromptEditor, TaskPromptButtons } from '../components/CustomPrompts'
import { PageHeader, TermText } from '../components/common'


const CustomPrompts: React.FC = () => {
  const { tp, tc } = usePageTranslation('customPrompts')
  const navigate = useNavigate()
  const location = useLocation()

  // 根据当前路径确定活跃的标签页
  const getActiveTabFromPath = () => {
    const path = location.pathname
    if (path.includes('/task-prompts')) {
      return 'task-prompts'
    } else {
      return 'project-prompts' // 默认为项目提示词
    }
  }

  const [activeTab, setActiveTab] = useState(getActiveTabFromPath())

  // 监听路径变化，更新活跃标签页
  useEffect(() => {
    const newActiveTab = getActiveTabFromPath()
    if (newActiveTab !== activeTab) {
      setActiveTab(newActiveTab)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  // 设置页面标题
  useEffect(() => {
    document.title = tp('pageTitle')
  }, [tp])

  // 处理标签页切换
  const handleTabChange = (key: string) => {
    setActiveTab(key)
    // 更新URL路径
    navigate(`/todo-for-ai/pages/custom-prompts/${key}`, { replace: true })
  }

  // 处理变量文档点击
  const handleVariableDocsClick = () => {
    navigate('/todo-for-ai/pages/variable-docs')
  }

  return (
    <div style={{ padding: '24px' }}>
      <PageHeader
        title={tp('title')}
        summary={<TermText text={tp('description')} only={['customPrompt', 'task']} />}
        intro={{
          storageKey: 'page-intro:customPrompts:v1',
          title: tc('pageIntro.customPrompts.title'),
          description: <TermText text={tc('pageIntro.customPrompts.desc')} only={['customPrompt']} />,
        }}
      />
      <Space direction="vertical" size="large" style={{ width: '100%' }}>

        {/* 主要内容 */}
        <Card>
          <Tabs
            activeKey={activeTab}
            onChange={handleTabChange}
            items={[
              {
                key: 'project-prompts',
                label: (
                  <span>
                    <EditOutlined />
                    {tp('tabs.projectPrompts')}
                  </span>
                ),
                children: (
                  <ProjectPromptEditor onVariableDocsClick={handleVariableDocsClick} />
                )
              },
              {
                key: 'task-prompts',
                label: (
                  <span>
                    <EditOutlined />
                    {tp('tabs.taskPrompts')}
                  </span>
                ),
                children: (
                  <TaskPromptButtons onVariableDocsClick={handleVariableDocsClick} />
                )
              }
            ]}
          />
        </Card>
      </Space>
    </div>
  )
}

export default CustomPrompts
