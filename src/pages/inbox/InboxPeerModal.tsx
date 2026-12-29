import {
  Avatar,
  Button,
  Empty,
  Input,
  Modal,
  Select,
  Spin,
  Typography,
} from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import type { InboxPeerItem } from '../../api/inbox'
import { PeerTag } from './PeerTag'
import { avatarText, isAgentPeer } from './types'

const { Text } = Typography

interface InboxPeerModalProps {
  open: boolean
  peers: InboxPeerItem[]
  loading: boolean
  search: string
  typeFilter: 'all' | 'user' | 'agent'
  onSearchChange: (value: string) => void
  onTypeChange: (value: 'all' | 'user' | 'agent') => void
  onSearch: () => void
  onChoose: (peer: InboxPeerItem) => void
  onCancel: () => void
}

export function InboxPeerModal({
  open,
  peers,
  loading,
  search,
  typeFilter,
  onSearchChange,
  onTypeChange,
  onSearch,
  onChoose,
  onCancel,
}: InboxPeerModalProps) {
  return (
    <Modal
      title="新建会话"
      open={open}
      onCancel={onCancel}
      footer={null}
      width={560}
    >
      <div className="inbox-peer-search">
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onPressEnter={onSearch}
          placeholder="搜索真实用户或 Agent"
          prefix={<SearchOutlined />}
          allowClear
          data-testid="inbox-peer-search"
        />
        <Select
          value={typeFilter}
          style={{ width: 130 }}
          options={[
            { label: '全部', value: 'all' },
            { label: '真实用户', value: 'user' },
            { label: 'Agent', value: 'agent' },  // tips-coverage-ignore: 会话对端类型枚举值，选项含义由下拉标签解释
          ]}
          onChange={(value) => onTypeChange(value)}
        />
        <Button onClick={onSearch}>搜索</Button>
      </div>
      {loading ? (
        <div className="inbox-center">
          <Spin />
        </div>
      ) : peers.length === 0 ? (
        <Empty description="暂无可通信对象" />
      ) : (
        <div className="inbox-peer-list">
          {peers.map((peer) => (
            <button
              type="button"
              key={peer.key}
              className="inbox-peer-item"
              data-testid={`inbox-peer-${peer.key}`}
              onClick={() => onChoose(peer)}
            >
              <Avatar size={34} src={peer.avatar_url || undefined}>
                {avatarText(peer.display_name)}
              </Avatar>
              <span className="inbox-peer-main">
                <span className="inbox-peer-top">
                  <Text strong>{peer.display_name}</Text>
                  <PeerTag peer={peer} />
                </span>
                <span className="inbox-peer-subtitle">
                  {peer.subtitle || (isAgentPeer(peer) ? 'Agent' : '真实用户')}
                  {peer.description ? ` · ${peer.description}` : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
