import type {
  InboxActorSummary,
  InboxActorType,
  InboxMessage,
} from '../../api/inbox'

export type ActivePeer = InboxActorSummary & {
  actor_type?: InboxActorType
  subtitle?: string
}

export function formatInboxTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function sortMessagesAsc(items: InboxMessage[]): InboxMessage[] {
  return [...items].sort((a, b) => {
    const byTime = String(a.created_at || '').localeCompare(String(b.created_at || ''))
    return byTime !== 0 ? byTime : a.id - b.id
  })
}

export function makeClientMessageId(): string {
  const random = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `ui-${random}`
}

export function avatarText(name: string | undefined): string {
  return (name || '?').trim().slice(0, 1).toUpperCase()
}

export function isAgentPeer(peer: { type?: string; actor_type?: string }): boolean {
  return (peer.type || peer.actor_type) === 'agent'
}
