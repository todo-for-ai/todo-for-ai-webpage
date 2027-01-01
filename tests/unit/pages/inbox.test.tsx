/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type {
  InboxConversationItem,
  InboxMessage,
  InboxPeerItem,
} from '../../../src/api/inbox'

const api = vi.hoisted(() => ({
  listConversations: vi.fn(),
  listMessages: vi.fn(),
  sendMessage: vi.fn(),
  markMessagesRead: vi.fn(),
  markMessageRead: vi.fn(),
  archiveMessage: vi.fn(),
  archiveRead: vi.fn(),
  listPeers: vi.fn(),
  getUnreadCount: vi.fn(),
  getMessage: vi.fn(),
}))

const wsHandlers = vi.hoisted(() => new Map<string, (data: any) => void>())
const sseState = vi.hoisted(() => ({ options: null as any }))

vi.mock('../../../src/api/inbox', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/api/inbox')>()
  return { ...actual, inboxApi: api }
})
vi.mock('../../../src/services/websocketService', () => ({
  wsService: {
    on: vi.fn((event: string, handler: (data: any) => void) => {
      wsHandlers.set(event, handler)
      return () => {
        if (wsHandlers.get(event) === handler) wsHandlers.delete(event)
      }
    }),
  },
}))
vi.mock('../../../src/hooks/useCollaborationSSE', () => ({
  useCollaborationSSE: vi.fn((options: any) => {
    sseState.options = options
  }),
}))

import Inbox from '../../../src/pages/Inbox'
import { useAuthStore } from '../../../src/stores/useAuthStore'

configure({ asyncUtilTimeout: 10000 })

const itSlow = (name: string, fn: () => Promise<void>) => it(name, fn, 30000)

const alice = {
  type: 'user' as const,
  id: 1,
  key: 'u:1',
  name: 'Alice',
  display_name: 'Alice',
  username: 'alice',
  nickname: null,
  full_name: null,
  avatar_url: null,
}

const bob = {
  type: 'user' as const,
  id: 2,
  key: 'u:2',
  name: 'Bob',
  display_name: 'Bob',
  username: 'bob',
  nickname: null,
  full_name: null,
  avatar_url: null,
}

const agentSummary = {
  type: 'agent' as const,
  id: 7,
  key: 'a:7',
  name: 'coder-agent',
  display_name: 'Coder Agent',
  avatar_url: null,
  kind: 'personal',
  status: 'active',
  owner_id: 1,
  workspace_id: 1,
  description: '代码助手',
  is_personal_agent: true,
  is_enabled: true,
}

const bobPeer: InboxPeerItem = {
  actor_type: 'user',
  type: 'user',
  id: 2,
  key: 'u:2',
  name: 'Bob',
  display_name: 'Bob',
  username: 'bob',
  avatar_url: null,
  subtitle: '@bob',
}

const agentPeer: InboxPeerItem = {
  actor_type: 'agent',
  type: 'agent',
  id: 7,
  key: 'a:7',
  name: 'coder-agent',
  display_name: 'Coder Agent',
  avatar_url: null,
  owner_id: 1,
  workspace_id: 1,
  workspace_name: '默认工作区',
  kind: 'personal',
  is_personal_agent: true,
  description: '代码助手',
  subtitle: '默认工作区 · Personal Agent',
}

const pagination = {
  page: 1,
  per_page: 100,
  total: 1,
  pages: 1,
  has_prev: false,
  has_next: false,
}

const makeMessage = (over: Partial<InboxMessage> = {}): InboxMessage => ({
  id: 101,
  thread_key: 'u:1|u:2',
  content: '你好 Alice',
  sender_type: 'user',
  sender_id: 2,
  sender_key: 'u:2',
  sender_user_id: 2,
  sender_agent_id: null,
  sender: bob,
  recipient_type: 'user',
  recipient_id: 1,
  recipient_key: 'u:1',
  recipient_user_id: 1,
  recipient_agent_id: null,
  recipient: alice,
  from_user_id: 2,
  from_agent_id: null,
  to_user_id: 1,
  to_agent_id: null,
  direction: 'incoming',
  is_read: false,
  read_at: null,
  unread: true,
  is_archived: false,
  archived_at: null,
  task_id: null,
  task: null,
  metadata: {},
  client_message_id: null,
  created_at: '2026-12-23T10:00:00',
  updated_at: '2026-12-23T10:00:00',
  ...over,
})

const outgoingMessage = (over: Partial<InboxMessage> = {}): InboxMessage => makeMessage({
  id: 102,
  content: '你好 Bob',
  sender_type: 'user',
  sender_id: 1,
  sender_key: 'u:1',
  sender_user_id: 1,
  sender_agent_id: null,
  sender: alice,
  recipient_type: 'user',
  recipient_id: 2,
  recipient_key: 'u:2',
  recipient_user_id: 2,
  recipient_agent_id: null,
  recipient: bob,
  from_user_id: 1,
  from_agent_id: null,
  to_user_id: 2,
  to_agent_id: null,
  direction: 'outgoing',
  is_read: true,
  read_at: '2026-12-23T10:01:00',
  unread: false,
  ...over,
})

const conversation = (over: Partial<InboxConversationItem> = {}): InboxConversationItem => ({
  thread_key: 'u:1|u:2',
  peer: bob,
  last_message: makeMessage(),
  last_message_id: 101,
  last_message_at: '2026-12-23T10:00:00',
  unread_count: 1,
  message_count: 1,
  ...over,
})

const renderPage = (entry = '/todo-for-ai/pages/inbox') => render(
  <MemoryRouter initialEntries={[entry]}>
    <Inbox />
  </MemoryRouter>,
)

beforeEach(() => {
  vi.clearAllMocks()
  wsHandlers.clear()
  sseState.options = null
  useAuthStore.setState({
    user: {
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      role: 'user',
      status: 'active',
      auth0_user_id: 'user-1',
      email_verified: true,
      created_at: '2026-12-01T00:00:00',
      updated_at: '2026-12-01T00:00:00',
    } as any,
    isAuthenticated: true,
  })
  api.listConversations.mockResolvedValue({
    items: [conversation()],
    pagination,
    unread_count: 1,
  })
  api.listMessages.mockResolvedValue({
    items: [makeMessage(), outgoingMessage()],
    pagination,
    unread_count: 1,
  })
  api.markMessagesRead.mockResolvedValue({ updated: 1, unread_count: 0 })
  api.sendMessage.mockResolvedValue(outgoingMessage({ id: 103 }))
  api.markMessageRead.mockResolvedValue(makeMessage({ is_read: true }))
  api.archiveMessage.mockResolvedValue(makeMessage({ is_archived: true }))
  api.archiveRead.mockResolvedValue({ archived: 1, unread_count: 0 })
  api.listPeers.mockResolvedValue({ items: [bobPeer, agentPeer], count: 2 })
})

describe('Inbox page', () => {
  itSlow('loads conversations, opens the first thread and marks unread incoming messages read', async () => {
    renderPage()

    expect(await screen.findByTestId('inbox-conversation-u:1|u:2')).toBeInTheDocument()
    const incomingRow = await screen.findByTestId('inbox-message-101')
    const outgoingRow = await screen.findByTestId('inbox-message-102')
    expect(within(incomingRow).getByText('你好 Alice')).toBeInTheDocument()
    expect(within(outgoingRow).getByText('你好 Bob')).toBeInTheDocument()
    expect(incomingRow).toHaveClass('is-incoming')
    expect(outgoingRow).toHaveClass('is-outgoing')

    expect(api.listMessages).toHaveBeenCalledWith(expect.objectContaining({
      threadKey: 'u:1|u:2',
      perPage: 100,
    }))
    await waitFor(() => {
      expect(api.markMessagesRead).toHaveBeenCalledWith({ thread_key: 'u:1|u:2' })
    })
  })

  itSlow('sends a message to the selected user with idempotency key and task id', async () => {
    renderPage()
    await screen.findByTestId('inbox-message-101')

    const input = screen.getByTestId('inbox-input') as HTMLTextAreaElement
    await waitFor(() => expect(input).not.toBeDisabled())
    const callsBefore = api.listMessages.mock.calls.length

    fireEvent.change(input, { target: { value: '  收到，马上处理  ' } })
    fireEvent.change(screen.getByTestId('inbox-task-input'), { target: { value: '5' } })
    fireEvent.click(screen.getByTestId('inbox-send'))

    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1))
    const payload = api.sendMessage.mock.calls[0][0]
    expect(payload).toEqual(expect.objectContaining({
      content: '收到，马上处理',
      to_user_id: 2,
      task_id: 5,
    }))
    expect(payload).not.toHaveProperty('to_agent_id')
    expect(payload.client_message_id).toMatch(/^ui-/)
    await waitFor(() => expect(input.value).toBe(''))
    await waitFor(() => {
      expect(api.listMessages.mock.calls.length).toBeGreaterThan(callsBefore)
    })
  })

  itSlow('starts a new conversation with a peer from the directory and sends to an Agent', async () => {
    api.listConversations.mockResolvedValue({
      items: [],
      pagination: { ...pagination, total: 0 },
      unread_count: 0,
    })
    api.listMessages.mockResolvedValue({
      items: [],
      pagination: { ...pagination, total: 0 },
      unread_count: 0,
    })
    renderPage()
    expect(await screen.findByText('暂无会话，点击「新建会话」开始沟通')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('inbox-new-conversation'))
    await waitFor(() => expect(api.listPeers).toHaveBeenCalledWith({
      type: undefined,
      q: undefined,
      limit: 50,
    }))
    expect(await screen.findByTestId('inbox-peer-a:7')).toBeInTheDocument()
    expect(screen.getByTestId('inbox-peer-u:2')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('inbox-peer-search'), { target: { value: 'Coder' } })
    fireEvent.click(screen.getByRole('button', { name: '搜 索' }))
    await waitFor(() => {
      expect(api.listPeers).toHaveBeenLastCalledWith({
        type: undefined,
        q: 'Coder',
        limit: 50,
      })
    })

    fireEvent.click(screen.getByTestId('inbox-peer-a:7'))
    const input = (await screen.findByTestId('inbox-input')) as HTMLTextAreaElement
    await waitFor(() => expect(input).not.toBeDisabled())
    expect(screen.getAllByText('Coder Agent').length).toBeGreaterThan(0)

    fireEvent.change(input, { target: { value: '帮我看看构建失败' } })
    fireEvent.click(screen.getByTestId('inbox-send'))
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1))
    const payload = api.sendMessage.mock.calls[0][0]
    expect(payload).toEqual(expect.objectContaining({
      content: '帮我看看构建失败',
      to_agent_id: 7,
    }))
    expect(payload).not.toHaveProperty('to_user_id')
    expect(payload.client_message_id).toMatch(/^ui-/)
    await waitFor(() => {
      expect(api.listMessages).toHaveBeenCalledWith(expect.objectContaining({
        threadKey: 'a:7|u:1',
      }))
    })
  })

  itSlow('keeps the newly chosen Agent peer when the previous thread messages are still visible', async () => {
    // 旧会话消息尚未被新会话请求替换时，不能用旧消息里的对端覆盖刚选的 Agent
    let resolveAgentThread: ((value: any) => void) | null = null
    api.listMessages.mockImplementation((params: any) => {
      if (params?.threadKey === 'a:7|u:1') {
        return new Promise((resolve) => {
          resolveAgentThread = resolve
        })
      }
      return Promise.resolve({
        items: [makeMessage(), outgoingMessage()],
        pagination: { ...pagination, total: 2 },
        unread_count: 1,
      })
    })

    renderPage()
    expect(await screen.findByTestId('inbox-message-102')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('inbox-new-conversation'))
    const peerButton = await screen.findByTestId('inbox-peer-a:7')
    fireEvent.click(peerButton)

    await waitFor(() => {
      expect(api.listMessages).toHaveBeenCalledWith(expect.objectContaining({
        threadKey: 'a:7|u:1',
      }))
    })
    // 新会话加载中：旧会话消息不得残留展示
    expect(screen.queryByTestId('inbox-message-102')).not.toBeInTheDocument()
    expect(screen.getAllByText('Coder Agent').length).toBeGreaterThan(0)

    const input = (await screen.findByTestId('inbox-input')) as HTMLTextAreaElement
    await waitFor(() => expect(input).not.toBeDisabled())
    fireEvent.change(input, { target: { value: '切会话后发给 Agent' } })
    fireEvent.click(screen.getByTestId('inbox-send'))

    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1))
    const payload = api.sendMessage.mock.calls[0][0]
    expect(payload).toEqual(expect.objectContaining({
      content: '切会话后发给 Agent',
      to_agent_id: 7,
    }))
    expect(payload).not.toHaveProperty('to_user_id')

    resolveAgentThread?.({
      items: [],
      pagination: { ...pagination, total: 0 },
      unread_count: 0,
    })
  })

  itSlow('supports toggling read and archive on incoming messages', async () => {
    renderPage()
    await screen.findByTestId('inbox-message-101')
    await waitFor(() => {
      expect(api.markMessagesRead).toHaveBeenCalled()
    })

    const row = screen.getByTestId('inbox-message-101')
    fireEvent.click(within(row).getByRole('button', { name: /标为未读/ }))
    await waitFor(() => {
      expect(api.markMessageRead).toHaveBeenCalledWith(101, false)
    })

    await waitFor(() => expect(api.markMessageRead).toHaveBeenCalled())
    const archiveRow = screen.getByTestId('inbox-message-101')
    fireEvent.click(within(archiveRow).getByRole('button', { name: /归档/ }))
    await waitFor(() => {
      expect(api.archiveMessage).toHaveBeenCalledWith(101, true)
    })
  })

  itSlow('supports bulk read, archiving read messages and showing archived messages', async () => {
    renderPage()
    await screen.findByTestId('inbox-message-101')

    const bulkButton = screen.getByRole('button', { name: /全部已读/ })
    await waitFor(() => expect(bulkButton).not.toBeDisabled())
    fireEvent.click(bulkButton)
    await waitFor(() => {
      expect(api.markMessagesRead).toHaveBeenCalledWith({ all: true })
    })

    fireEvent.click(screen.getByRole('button', { name: /归档已读/ }))
    await waitFor(() => expect(api.archiveRead).toHaveBeenCalledTimes(1))

    const beforeCalls = api.listConversations.mock.calls.length
    fireEvent.click(screen.getByText('显示已归档'))
    await waitFor(() => {
      expect(api.listConversations.mock.calls.length).toBeGreaterThan(beforeCalls)
    })
    expect(api.listConversations).toHaveBeenLastCalledWith({ includeArchived: true })
    await waitFor(() => {
      expect(api.listMessages).toHaveBeenLastCalledWith(expect.objectContaining({
        includeArchived: true,
      }))
    })
  })

  itSlow('refreshes on WebSocket inbox events, message notifications and SSE events', async () => {
    renderPage()
    await screen.findByTestId('inbox-message-101')

    const beforeWs = api.listConversations.mock.calls.length
    expect(wsHandlers.has('inbox.message')).toBe(true)
    await act(async () => {
      wsHandlers.get('inbox.message')!({ id: 1, content: '新消息' })
    })
    await waitFor(() => {
      expect(api.listConversations.mock.calls.length).toBeGreaterThan(beforeWs)
    })

    const beforeOtherNotification = api.listConversations.mock.calls.length
    await act(async () => {
      wsHandlers.get('notification')!({
        id: 9,
        category: 'task',
        event_type: 'task.assigned',
        resource_type: 'task',
      })
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(api.listConversations.mock.calls.length).toBe(beforeOtherNotification)

    const beforeNotif = api.listConversations.mock.calls.length
    await act(async () => {
      wsHandlers.get('notification')!({
        id: 10,
        category: 'message',
        event_type: 'inbox.message',
        resource_type: 'inbox_message',
      })
    })
    await waitFor(() => {
      expect(api.listConversations.mock.calls.length).toBeGreaterThan(beforeNotif)
    })

    const beforeSse = api.listConversations.mock.calls.length
    expect(sseState.options?.enabled).toBe(true)
    await act(async () => {
      sseState.options.onEvent?.({ event_type: 'inbox.message', payload: { message_id: 1 } })
    })
    await waitFor(() => {
      expect(api.listConversations.mock.calls.length).toBeGreaterThan(beforeSse)
    })
  })

  itSlow('opens the thread and focuses the message referenced by URL query params', async () => {
    const agentMessage = makeMessage({
      id: 55,
      thread_key: 'a:7|u:1',
      content: 'Agent 已处理完成',
      sender_type: 'agent',
      sender_id: 7,
      sender_key: 'a:7',
      sender_user_id: null,
      sender_agent_id: 7,
      sender: agentSummary,
      recipient_type: 'user',
      recipient_id: 1,
      recipient_key: 'u:1',
      recipient_user_id: 1,
      recipient_agent_id: null,
      recipient: alice,
      from_user_id: null,
      from_agent_id: 7,
      to_user_id: 1,
      to_agent_id: null,
    })
    api.listMessages.mockResolvedValue({
      items: [agentMessage],
      pagination: { ...pagination, total: 1 },
      unread_count: 1,
    })

    renderPage('/todo-for-ai/pages/inbox?peer_type=agent&peer_id=7&thread=a:7|u:1&message=55')

    expect(await screen.findByText('Agent 已处理完成')).toBeInTheDocument()
    expect(api.listMessages).toHaveBeenCalledWith(expect.objectContaining({
      threadKey: 'a:7|u:1',
    }))
    const focused = screen.getByTestId('inbox-message-55')
    expect(focused).toHaveClass('is-focused')
    // 会话头部显示名经 TermText 拆成「Coder 」+「Agent」问号锚点，按子串断言
    expect(screen.getAllByText(/Coder/).length).toBeGreaterThan(0)
  })

  itSlow('shows an error state with retry when conversations fail to load', async () => {
    api.listConversations
      .mockRejectedValueOnce(new Error('会话加载失败'))
      .mockResolvedValueOnce({
        items: [],
        pagination: { ...pagination, total: 0 },
        unread_count: 0,
      })
    renderPage()

    expect(await screen.findByText('会话加载失败')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /重 试/ }))
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledTimes(2))
    await waitFor(() => {
      expect(screen.queryByText('会话加载失败')).not.toBeInTheDocument()
    })
  })
})
