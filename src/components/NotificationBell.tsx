import React, { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Dropdown, Empty, Spin, Tooltip, Typography, message } from 'antd'
import { BellOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import {
  formatRelativeTime,
  notificationLevelDotColorMap,
  useNotifications,
} from '../modules/notifications'
import type { NotificationItem } from '../api/notificationTypes'
import { wsService } from '../services/websocketService'
import { getErrorMessage } from '../utils/errorUtils'

const { Text } = Typography

const NOTIFICATION_PAGE = '/todo-for-ai/pages/notifications'

const NotificationBell: React.FC = () => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { loading, items, unreadCount, markAsRead, markAllAsRead, reload } = useNotifications({
    page: 1,
    perPage: 10,
  })

  const refresh = useCallback(() => {
    void reload().catch((error) => {
      console.error('Failed to refresh notifications:', error)
    })
  }, [reload])

  // 兜底轮询：WebSocket 不可用时仍能收到新通知
  useEffect(() => {
    const interval = setInterval(refresh, 30000)
    return () => clearInterval(interval)
  }, [refresh])

  // 实时刷新：后端落库后会向 user:<id> 房间推 notification 事件
  useEffect(() => {
    const offNotification = wsService.on('notification', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      offNotification()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  const handleClickItem = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await markAsRead(item.id)
      } catch (error) {
        message.error(getErrorMessage(error, '标记已读失败'))
      }
    }
    setOpen(false)
    navigate(item.link_url || NOTIFICATION_PAGE)
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead()
    } catch (error) {
      message.error(getErrorMessage(error, '全部已读失败'))
    }
  }

  const visibleItems = items.slice(0, 8)
  const borderColor = 'color-mix(in srgb, var(--mario-black, #1f2430) 12%, transparent)'
  const secondaryColor = 'color-mix(in srgb, var(--mario-black, #1f2430) 62%, transparent)'

  const listContent = (
    <div
      style={{
        width: 380,
        maxWidth: 'calc(100vw - 24px)',
        background: 'var(--mario-white, #fff)',
        color: 'var(--mario-black, rgba(0, 0, 0, 0.88))',
        borderRadius: 6,
        border: `1px solid ${borderColor}`,
        boxShadow: '0 6px 16px rgba(31, 36, 48, 0.12)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: `1px solid ${borderColor}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <Text strong style={{ color: 'inherit' }}>通知中心</Text>
          <Text style={{ fontSize: 12, color: secondaryColor }}>
            {unreadCount > 0 ? `${unreadCount} 条未读` : '已全部读'}
          </Text>
        </div>
        <Button
          size="small"
          type="link"
          disabled={unreadCount === 0 || loading}
          onClick={() => void handleMarkAllRead()}
          data-testid="notification-bell-mark-all"
        >
          全部已读
        </Button>
      </div>

      <Spin spinning={loading && visibleItems.length === 0}>
        {visibleItems.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="暂无通知"
            style={{ padding: '18px 0', margin: 0 }}
          />
        ) : (
          <div style={{ maxHeight: 400, overflowY: 'auto' }}>
            {visibleItems.map((item) => (
              <div
                key={item.id}
                data-testid="notification-bell-item"
                role="button"
                tabIndex={0}
                onClick={() => void handleClickItem(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    void handleClickItem(item)
                  }
                }}
                style={{
                  cursor: 'pointer',
                  padding: '10px 16px',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  borderBottom: `1px solid ${borderColor}`,
                  background: item.is_read
                    ? 'transparent'
                    : 'color-mix(in srgb, #1677ff 5%, transparent)',
                  opacity: item.is_read ? 0.72 : 1,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    marginTop: 6,
                    flexShrink: 0,
                    background: item.is_read
                      ? 'transparent'
                      : (notificationLevelDotColorMap[item.level] || '#1677ff'),
                    border: item.is_read ? `1px solid ${borderColor}` : 'none',
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Text
                      strong={!item.is_read}
                      style={{
                        color: 'inherit',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.title}
                    </Text>
                    <span style={{ fontSize: 11, color: secondaryColor, flexShrink: 0 }}>
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: secondaryColor,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.body || item.event_type}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div style={{ padding: '8px 16px', borderTop: `1px solid ${borderColor}`, textAlign: 'center' }}>
          <Button
            type="link"
            size="small"
            data-testid="notification-bell-view-all"
            onClick={() => {
              setOpen(false)
              navigate(NOTIFICATION_PAGE)
            }}
          >
            查看全部通知
          </Button>
        </div>
      </Spin>
    </div>
  )

  return (
    <Dropdown
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (nextOpen) refresh()
      }}
      popupRender={() => listContent}
      placement="bottomRight"
      trigger={['click']}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="通知中心"
        data-testid="notification-bell"
        style={{ cursor: 'pointer', padding: '0 12px', display: 'flex', alignItems: 'center' }}
      >
        <Tooltip title="通知中心">
          <Badge count={unreadCount} overflowCount={99} size="small">
            <BellOutlined style={{ fontSize: 20, color: 'var(--mario-black, #666)' }} />
          </Badge>
        </Tooltip>
      </div>
    </Dropdown>
  )
}

export default NotificationBell
