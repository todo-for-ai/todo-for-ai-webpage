import { Tag } from 'antd'
import { isAgentPeer } from './types'

interface PeerTagProps {
  peer: {
    type?: string
    actor_type?: string
    is_personal_agent?: boolean
  }
}

export function PeerTag({ peer }: PeerTagProps) {
  if (isAgentPeer(peer)) {
    return (
      <Tag
        color={peer.is_personal_agent ? 'cyan' : 'blue'}
        style={{ marginInlineEnd: 0 }}
      >
        {peer.is_personal_agent ? 'Personal Agent' : 'Agent'}
      </Tag>
    )
  }
  return (
    <Tag color="green" style={{ marginInlineEnd: 0 }}>
      真实用户
    </Tag>
  )
}
