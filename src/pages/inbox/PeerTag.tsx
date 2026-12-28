import { Tag } from 'antd'
import { isAgentPeer } from './types'
import { Tips } from '../../components/common'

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
      <Tips
        tipId={peer.is_personal_agent ? 'inbox.peerPersonalAgent' : 'inbox.peerAgent'}
        template="{{term:agent}} 对方是 Agent 时会自动回复执行结果；Personal Agent 是你的个人助手，代表你处理日常事务。"
      >
        <Tag
          color={peer.is_personal_agent ? 'cyan' : 'blue'}
          style={{ marginInlineEnd: 0 }}
        >
          {peer.is_personal_agent ? 'Personal Agent' : 'Agent'}
        </Tag>
      </Tips>
    )
  }
  return (
    <Tips tipId="inbox.peerPerson" content="真实用户：账号背后是人；你发出的消息会出现在对方的通知与收件箱。">
      <Tag color="green" style={{ marginInlineEnd: 0 }}>
        真实用户
      </Tag>
    </Tips>
  )
}
