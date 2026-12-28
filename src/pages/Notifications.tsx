import { useCallback, useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Empty,
  List,
  Pagination,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from 'antd'
import {
  CheckOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import type { NotificationItem } from '../api/notificationTypes'
import {
  formatNotificationTime,
  notificationCategoryLabelMap,
  notificationCategoryOptions,
  notificationLevelColorMap,
  notificationLevelDotColorMap,
  notificationLevelLabelMap,
  useNotifications,
} from '../modules/notifications'
import { PageIntro } from '../components/common/PageIntro'
import { Tips } from '../components/common'
import { usePageTranslation } from '../i18n/hooks/useTranslation'
import { wsService } from '../services/websocketService'
import { getErrorMessage } from '../utils/errorUtils'

const { Title, Paragraph, Text } = Typography

const PER_PAGE = 20

const Notifications = () => {
  const { tc } = usePageTranslation('common')
  const navigate = useNavigate()
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [category, setCategory] = useState('all')
  const [page, setPage] = useState(1)
  const [actionLoading, setActionLoading] = useState(false)

  const {
    loading,
    items,
    unreadCount,
    unreadByCategory,
    pagination,
    reload,
    markAsRead,
    markAsUnread,
    archive,
    markAllAsRead,
    archiveRead,
  } = useNotifications({
    unreadOnly: onlyUnread,
    category,
    page,
    perPage: PER_PAGE,
  })

  useEffect(() => {
    document.title = '通知中心 - Todo for AI'
  }, [])

  const refresh = useCallback(() => {
    void reload().catch((error) => {
      console.error('Failed to load notifications:', error)
    })
  }, [reload])

  // 收到后端实时推送（或窗口重新聚焦）时刷新当前页
  useEffect(() => {
    const offNotification = wsService.on('notification', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      offNotification()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  const handleOpenNotification = async (item: NotificationItem) => {
    try {
      if (!item.is_read) {
        await markAsRead(item.id)
      }
    } catch (error) {
      message.error(getErrorMessage(error, '标记已读失败'))
    }
    if (item.link_url) {
      navigate(item.link_url)
    }
  }

  const handleToggleRead = async (item: NotificationItem) => {
    try {
      if (item.is_read) {
        await markAsUnread(item.id)
        message.success('已标为未读')
      } else {
        await markAsRead(item.id)
      }
    } catch (error) {
      message.error(getErrorMessage(error, '更新通知状态失败'))
    }
  }

  const handleArchive = async (item: NotificationItem) => {
    try {
      await archive(item.id)
      // 归档后当前页可能空掉，回退到上一页
      if (items.length === 1 && page > 1) setPage(page - 1)
      message.success('已归档')
    } catch (error) {
      message.error(getErrorMessage(error, '归档通知失败'))
    }
  }

  const handleMarkAllRead = async () => {
    setActionLoading(true)
    try {
      await markAllAsRead()
      message.success('已全部标记为已读')
    } catch (error) {
      message.error(getErrorMessage(error, '批量已读失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleArchiveRead = async () => {
    setActionLoading(true)
    try {
      await archiveRead()
      setPage(1)
      message.success('已清理已读通知')
    } catch (error) {
      message.error(getErrorMessage(error, '清理已读通知失败'))
    } finally {
      setActionLoading(false)
    }
  }

  const renderItem = (item: NotificationItem) => {
    const levelLabel = notificationLevelLabelMap[item.level] || item.level
    const categoryLabel = notificationCategoryLabelMap[item.category] || item.category
    return (
      <List.Item
        data-testid="notification-row"
        style={{
          cursor: item.link_url ? 'pointer' : 'default',
          padding: '12px 8px',
          opacity: item.is_read ? 0.78 : 1,
        }}
        onClick={() => void handleOpenNotification(item)}
        actions={[
          <Button
            key="toggle-read"
            type="link"
            size="small"
            icon={item.is_read ? <UndoOutlined /> : <CheckOutlined />}
            onClick={(event) => {
              event.stopPropagation()
              void handleToggleRead(item)
            }}
          >
            {item.is_read ? '标为未读' : '标为已读'}
          </Button>,
          <Popconfirm
            key="archive"
            title="归档这条通知？"
            description="归档后不会再出现在通知列表中。"
            okText="归档"
            cancelText="取消"
            onConfirm={(event) => {
              event?.stopPropagation()
              void handleArchive(item)
            }}
            onCancel={(event) => event?.stopPropagation()}
          >
            <Button
              type="link"
              size="small"
              icon={<DeleteOutlined />}
              onClick={(event) => event.stopPropagation()}
            >
              归档
            </Button>
          </Popconfirm>,
        ]}
      >
        <List.Item.Meta
          title={(
            <Space wrap size={6} align="center">
              <span
                aria-hidden
                style={{
                  display: 'inline-block',
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: item.is_read
                    ? '#8c8c8c'
                    : (notificationLevelDotColorMap[item.level] || '#1677ff'),
                }}
              />
              <Text strong={!item.is_read}>{item.title}</Text>
              <Tips tipId="notification.level" template="{{term:notificationLevel}}">
                <Tag color={notificationLevelColorMap[item.level] || 'blue'} style={{ marginInlineEnd: 0 }}>
                  {levelLabel}
                </Tag>
              </Tips>
              <Tag color="default" style={{ marginInlineEnd: 0 }}>{categoryLabel}</Tag>
              {!item.is_read && <Tag color="gold" style={{ marginInlineEnd: 0 }}>未读</Tag>}
            </Space>
          )}
          description={(
            <Space direction="vertical" size={2} style={{ width: '100%' }}>
              <Text type="secondary">{item.body || item.event_type}</Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatNotificationTime(item.created_at)}
              </Text>
            </Space>
          )}
        />
      </List.Item>
    )
  }

  return (
    <div className="page-container" data-testid="notifications-page">
      <PageIntro
        storageKey="page-intro:notifications:v2"
        title={tc('pageIntro.notifications.title')}
        description={tc('pageIntro.notifications.desc')}
      />
      <div className="page-header">
        <Title level={2} className="page-title">通知中心</Title>
        <Paragraph className="page-description">
          查看任务创建、完成、被分配和被提及等站内消息，并管理未读与归档状态。
        </Paragraph>
      </div>

      <Card
        extra={(
          <Space wrap>
            <Tips tipId="notification.onlyUnread" template="{{term:inboxUnread}} 切换后列表只显示未读通知。">
              <Segmented
                value={onlyUnread ? 'unread' : 'all'}
                onChange={(value) => {
                  setPage(1)
                  setOnlyUnread(value === 'unread')
                }}
                options={[
                  { label: '全部', value: 'all' },
                  { label: `仅未读${unreadCount > 0 ? ` (${unreadCount})` : ''}`, value: 'unread' },
                ]}
              />
            </Tips>
            <Tips tipId="notification.category" content="按通知类别筛选，例如任务、审批、Agent 运行结果；括号里是该类别下的未读数。">
              <Select
                value={category}
                style={{ width: 130 }}
                onChange={(value) => {
                  setPage(1)
                  setCategory(value)
                }}
                options={notificationCategoryOptions.map((option) => (
                  option.value === 'all'
                    ? option
                    : {
                        ...option,
                        label: `${option.label}${unreadByCategory[option.value] ? ` (${unreadByCategory[option.value]})` : ''}`,
                      }
                ))}
              />
            </Tips>
            <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading && items.length === 0}>
              刷新
            </Button>
            <Button
              disabled={unreadCount === 0}
              loading={actionLoading}
              onClick={() => void handleMarkAllRead()}
            >
              全部已读
            </Button>
            <Popconfirm
              title="归档所有已读通知？"
              description="归档后不再出现在通知列表中。"
              okText="清理"
              cancelText="取消"
              onConfirm={() => void handleArchiveRead()}
            >
              <Button danger loading={actionLoading}>清理已读</Button>
            </Popconfirm>
          </Space>
        )}
        title={(
          <Space>
            <span>通知列表</span>
            <Badge count={unreadCount} overflowCount={99} showZero={false} />
          </Space>
        )}
      >
        <List
          loading={loading}
          dataSource={items}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={onlyUnread ? '没有未读通知' : '暂无通知'}
              >
                {onlyUnread && (
                  <Button size="small" onClick={() => { setPage(1); setOnlyUnread(false) }}>
                    查看全部通知
                  </Button>
                )}
              </Empty>
            ),
          }}
          renderItem={renderItem}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <Pagination
            current={pagination.page || page}
            pageSize={pagination.per_page || PER_PAGE}
            total={pagination.total || 0}
            showSizeChanger={false}
            showTotal={(total) => `共 ${total} 条`}
            onChange={(nextPage) => setPage(nextPage)}
            hideOnSinglePage
          />
        </div>
      </Card>
    </div>
  )
}

export default Notifications
