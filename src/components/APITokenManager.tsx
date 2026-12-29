import React, { useEffect, useState, useCallback } from 'react'
import { Card, Table, Button, Space, Tag, Modal, Form, Input, message, Popconfirm } from 'antd'
import { PlusOutlined, DeleteOutlined, EyeOutlined, CopyOutlined } from '@ant-design/icons'
import { apiTokensApi } from '../api/apiTokens'
import type { ApiToken } from '../api/apiTokens'
import { useTranslation } from '../i18n/hooks/useTranslation'
import { getErrorMessage } from '../utils/errorUtils'
import { ColumnTips } from '../components/common'

const APITokenManager: React.FC = () => {
  const { tc } = useTranslation()
  const [tokens, setTokens] = useState<ApiToken[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [form] = Form.useForm()
  const [visibleTokens, setVisibleTokens] = useState<Set<number>>(new Set())
  const [revealedTokens, setRevealedTokens] = useState<Record<number, string>>({})
  const [revealingTokenIds, setRevealingTokenIds] = useState<Set<number>>(new Set())

  const loadTokens = useCallback(async () => {
    setLoading(true)
    try {
      const result = await apiTokensApi.list()
      setTokens(result)
    } catch (error) {
      message.error(getErrorMessage(error, tc('apiTokenManager.messages.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [tc])

  useEffect(() => {
    loadTokens()
  }, [loadTokens])

  const handleCreateToken = async (values: Record<string, unknown>) => {
    try {
      await apiTokensApi.create(values as never)
      message.success(tc('apiTokenManager.messages.createSuccess'))
      setModalVisible(false)
      form.resetFields()
      loadTokens()
    } catch (error) {
      message.error(getErrorMessage(error, tc('apiTokenManager.messages.createFailed')))
    }
  }

  const handleDeleteToken = async (tokenId: number) => {
    try {
      await apiTokensApi.delete(tokenId)
      message.success(tc('apiTokenManager.messages.deleteSuccess'))
      loadTokens()
    } catch (error) {
      message.error(getErrorMessage(error, tc('apiTokenManager.messages.deleteFailed')))
    }
  }

  const toggleTokenVisibility = async (record: ApiToken) => {
    const tokenId = record.id

    if (visibleTokens.has(tokenId)) {
      setVisibleTokens((prev) => {
        const next = new Set(prev)
        next.delete(tokenId)
        return next
      })
      return
    }

    if (!revealedTokens[tokenId]) {
      setRevealingTokenIds((prev) => {
        const next = new Set(prev)
        next.add(tokenId)
        return next
      })
      try {
        const token = await apiTokensApi.reveal(tokenId)
        setRevealedTokens((prev) => ({ ...prev, [tokenId]: token }))
      } catch (error) {
        message.error(getErrorMessage(error, tc('apiTokenManager.messages.loadFailed')))
        return
      } finally {
        setRevealingTokenIds((prev) => {
          const next = new Set(prev)
          next.delete(tokenId)
          return next
        })
      }
    }

    setVisibleTokens((prev) => {
      const next = new Set(prev)
      next.add(tokenId)
      return next
    })
  }

  const copyToClipboard = (text: string) => {
    if (!text) {
      message.error(tc('apiTokenManager.messages.copyFailed'))
      return
    }
    navigator.clipboard.writeText(text).then(() => {
      message.success(tc('apiTokenManager.messages.copySuccess'))
    }).catch(() => {
      message.error(tc('apiTokenManager.messages.copyFailed'))
    })
  }

  const columns = [
    {
      title: tc('apiTokenManager.table.name'),
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: <ColumnTips label={tc('apiTokenManager.table.token')} term="tokenUsage" />,
      dataIndex: 'token',
      key: 'token',
      render: (token: string, record: ApiToken) => (
        <Space align="center">
          <code>
            {(() => {
              const revealedToken = revealedTokens[record.id]
              const copyableToken = revealedToken || (token && !token.includes('*') ? token : '')
              const maskedToken = record.prefix ? `${record.prefix}${'*'.repeat(12)}` : '*'.repeat(20)
              return visibleTokens.has(record.id) && copyableToken ? copyableToken : maskedToken
            })()}
          </code>
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            loading={revealingTokenIds.has(record.id)}
            onClick={() => { void toggleTokenVisibility(record) }}
          />
          <Button
            type="text"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => {
              const revealedToken = revealedTokens[record.id]
              const copyableToken = revealedToken || (token && !token.includes('*') ? token : '')
              copyToClipboard(copyableToken)
            }}
          />
        </Space>
      ),
    },
    {
      title: tc('apiTokenManager.table.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'red'}>
          {status === 'active' ? tc('status.active') : tc('status.disabled')}
        </Tag>
      ),
    },
    {
      title: tc('apiTokenManager.table.createdAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: tc('apiTokenManager.table.actions'),
      key: 'actions',
      render: (_, record: ApiToken) => (
        <Space>
          <Popconfirm
            title={tc('apiTokenManager.confirmDelete')}
            onConfirm={() => handleDeleteToken(record.id)}
          >
            <Button danger size="small" icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>{tc('apiTokenManager.title')}</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalVisible(true)}
        >
          {tc('apiTokenManager.create')}
        </Button>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={tokens}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title=<ColumnTips label={tc('apiTokenManager.modalTitle')} term="apiToken" />
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
        }}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateToken}>
          <Form.Item
            name="name"
            label={tc('apiTokenManager.table.name')}
            rules={[{ required: true, message: tc('apiTokenManager.validation.nameRequired') }]}
          >
            <Input placeholder={tc('apiTokenManager.namePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default APITokenManager
