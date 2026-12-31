import React, { useEffect, useState } from 'react'
import { Alert, Button, Card, Input, List, Select, Space, Tabs, Tag, Typography, message } from 'antd'
import { CopyOutlined, RobotOutlined } from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { ColumnTips, PageHeader, TermText, Tips } from '../components/common'

const { Title, Paragraph, Text } = Typography

/** 生成客户端可复制的配置（令牌由用户粘贴，不预填，避免在页面里暴露） */
function buildClientConfig(client: string, token: string, baseUrl: string, toolset: string) {
  const env = {
    TODO_API_TOKEN: token || '<你的 API 令牌>',
    TODO_API_BASE_URL: baseUrl,
    TODO_MCP_TOOLSET: toolset,
  }
  if (client === 'claude-code') {
    return `claude mcp add todo-for-ai \\\n  --env TODO_API_TOKEN=${env.TODO_API_TOKEN} \\\n  --env TODO_API_BASE_URL=${env.TODO_API_BASE_URL} \\\n  --env TODO_MCP_TOOLSET=${env.TODO_MCP_TOOLSET} \\\n  -- npx -y @todo-for-ai/mcp`
  }
  if (client === 'codex') {
    return `[mcp_servers.todo-for-ai]\ncommand = "npx"\nargs = ["-y", "@todo-for-ai/mcp"]\n\n[mcp_servers.todo-for-ai.env]\nTODO_API_TOKEN = "${env.TODO_API_TOKEN}"\nTODO_API_BASE_URL = "${env.TODO_API_BASE_URL}"\nTODO_MCP_TOOLSET = "${env.TODO_MCP_TOOLSET}"`
  }
  // cursor / claude desktop 共用 JSON
  return JSON.stringify({
    mcpServers: {
      'todo-for-ai': {
        command: 'npx',
        args: ['-y', '@todo-for-ai/mcp'],
        env,
      },
    },
  }, null, 2)
}

const validTabs = ['skill', 'mcp', 'clients', 'openclaw']

const MCPInstallation: React.FC = () => {
  const { tp, tc } = usePageTranslation('mcpInstallation')
  const [searchParams, setSearchParams] = useSearchParams()
  const [clientKind, setClientKind] = useState<'claude-code' | 'codex' | 'json'>('claude-code')
  const [toolset, setToolset] = useState('standard')
  const [tokenInput, setTokenInput] = useState('')
  const apiBaseUrl = `${window.location.origin}/todo-for-ai/api/v1`
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab')
    return validTabs.includes(tabParam || '') ? tabParam! : 'skill'
  })

  useEffect(() => {
    document.title = tp('pageTitle')
    return () => { document.title = 'Todo for AI' }
  }, [tp])

  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (tabParam && validTabs.includes(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam)
    }
  }, [searchParams, activeTab])

  const handleTabChange = (key: string) => {
    setActiveTab(key)
    const newSearchParams = new URLSearchParams(searchParams)
    if (key === 'skill') {
      newSearchParams.delete('tab')
    } else {
      newSearchParams.set('tab', key)
    }
    setSearchParams(newSearchParams, { replace: true })
  }

  return (
    <div style={{ padding: '24px' }}>
      <PageHeader
        title={tp('title')}
        summary={<TermText text={tp('subtitle')} />}
        intro={{
          storageKey: 'page-intro:mcpInstallation:v1',
          title: tc('pageIntro.mcpInstallation.title'),
          description: <TermText text={tc('pageIntro.mcpInstallation.desc')} />,
        }}
      />

      <Tabs activeKey={activeTab} onChange={handleTabChange} size="large" items={[
        {
          key: 'skill',
          label: <ColumnTips label={tp('tabs.skill')} term="skill" />,
          children: (
            <Card>
              <Title level={4}><ColumnTips label={tp('skill.title')} term="skill" /></Title>
              <Paragraph><TermText text={tp('skill.description')} /></Paragraph>
              <Alert
                type="info"
                showIcon
                message={<TermText text={tp('skill.alertTitle')} only={['skill']} />}
                description={<TermText text={tp('skill.alertDescription')} />}
                style={{ marginBottom: 16 }}
              />
              <Paragraph>
                <Text code>{tp('skill.pathLabel')}</Text>: <Text>{tp('skill.pathValue')}</Text>
              </Paragraph>
              <List
                header={<strong>{tp('skill.stepsTitle')}</strong>}
                dataSource={[
                  tp('skill.steps.0'),
                  tp('skill.steps.1'),
                  tp('skill.steps.2'),
                  tp('skill.steps.3'),
                ]}
                renderItem={(item) => <List.Item><TermText text={item} /></List.Item>}
              />
            </Card>
          )
        },
        {
          key: 'mcp',
          label: <ColumnTips label={tp('tabs.mcp')} term="mcp" />,
          children: (
            <Card>
              <Title level={4}>{tp('mcp.title')}</Title>
              <Paragraph><TermText text={tp('mcp.description')} /></Paragraph>
              <Paragraph>
                <Text strong>{tp('mcp.commandTitle')}</Text>
              </Paragraph>
              <Paragraph>
                <Text code>{tp('mcp.command')}</Text>
              </Paragraph>
              <List
                header={<strong>{tp('mcp.recommendationsTitle')}</strong>}
                dataSource={[
                  tp('mcp.recommendations.0'),
                  tp('mcp.recommendations.1'),
                  tp('mcp.recommendations.2'),
                ]}
                renderItem={(item) => <List.Item><TermText text={item} /></List.Item>}
              />
            </Card>
          )
        },
        {
          key: 'clients',
          label: 'Claude Code / Codex',
          children: (
            <Card>
              <Title level={4}>
                <RobotOutlined style={{ marginRight: 8 }} />
                把 Claude Code / Codex / Cursor 接进来
              </Title>
              <Paragraph>
                本平台的 <Tips label="MCP" term="mcp" size="small" /> 服务是 <Text strong>stdio</Text> 模式：客户端把
                <Text code>npx -y @todo-for-ai/mcp</Text> 当子进程拉起即可，
                <Text strong>不要</Text>填一个 URL。
              </Paragraph>
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message="令牌不要写进命令行参数"
                description="实测 --api-token 会出现在 ps 输出里。请用下面的 env 配置；令牌只显示一次，粘贴后由客户端保存。"
              />
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Space wrap>
                  <span>客户端：</span>
                  <Select
                    value={clientKind}
                    onChange={setClientKind}
                    options={[
                      { value: 'claude-code', label: 'Claude Code' },
                      { value: 'codex', label: 'Codex' },
                      { value: 'json', label: 'Cursor / Claude Desktop (JSON)' },
                    ]}
                    style={{ width: 240 }}
                  />
                  <span>工具集：</span>
                  <Select
                    value={toolset}
                    onChange={setToolset}
                    options={[
                      { value: 'core', label: 'core（25，任务闭环）' },
                      { value: 'standard', label: 'standard（47，含编排）' },  // tips-coverage-ignore: 沙箱预设枚举值，选项含义由下拉标签解释
                      { value: 'all', label: 'all（275，全量）' },
                    ]}
                    style={{ width: 220 }}
                  />
                </Space>
                <Space wrap>
                  <span>API 令牌：</span>
                  <Input.Password
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="粘贴你的 todo4ai-… 令牌（仅用于生成本地配置）"
                    style={{ width: 360 }}
                  />
                  <Text type="secondary">令牌不会发往服务端</Text>
                </Space>
                <Card size="small" title={<Space><Tag>配置</Tag><Text type="secondary">API: {apiBaseUrl}</Text></Space>}>
                  <pre style={{
                    whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: 0,
                    fontSize: 12, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}>
                    {buildClientConfig(clientKind, tokenInput, apiBaseUrl, toolset)}
                  </pre>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    style={{ marginTop: 8 }}
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        buildClientConfig(clientKind, tokenInput, apiBaseUrl, toolset))
                      message.success('已复制')
                    }}
                  >
                    复制配置
                  </Button>
                </Card>
                <Paragraph type="secondary">
                  更多细节（常见问题、跨站协作用法）见仓库
                  <Text code>docs/AI_CLIENT_INTEGRATION.md</Text>。
                </Paragraph>
              </Space>
            </Card>
          )
        },
        {
          key: 'openclaw',
          label: <ColumnTips label={tp('tabs.openclaw')} term="openclaw" />,
          children: (
            <Card>
              <Title level={4}>{tp('openclaw.title')}</Title>
              <Paragraph><TermText text={tp('openclaw.description')} /></Paragraph>
              <Paragraph>
                <Text strong>{tp('openclaw.protocolTitle')}</Text>
              </Paragraph>
              <List
                dataSource={[
                  tp('openclaw.protocol.0'),
                  tp('openclaw.protocol.1'),
                  tp('openclaw.protocol.2'),
                  tp('openclaw.protocol.3'),
                ]}
                renderItem={(item) => <List.Item><TermText text={item} /></List.Item>}
              />
              <Alert type="warning" showIcon message={<TermText text={tp('openclaw.notice')} />} />
            </Card>
          )
        }
      ]} />
    </div>
  )
}

export default MCPInstallation
