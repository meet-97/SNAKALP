'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { CommercialUse } from '@/types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

async function identity() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const id = data?.claims?.sub
  if (error || typeof id !== 'string') return { supabase, userId: null as string | null, role: null as string | null }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  return { supabase, userId: id, role: profile?.role ?? null }
}

export type Invitation = {
  id: string
  status: 'pending' | 'accepted' | 'declined'
  created_at: string
  brief: {
    id: string
    title: string
    description: string
    brand_name: string | null
    deliverable_type: string
    style_tags: string[]
    aspect_ratio: string
    required_tools: string[]
    required_skills: string[]
    budget_min: number
    budget_max: number
    deadline_days: number
    commercial_use: CommercialUse | null
  } | null
}
export type NotificationItem = { id: string; type: string; title: string; body: string; href: string; read_at: string | null; created_at: string }
export type ConversationItem = { id: string; brief_id: string; created_at: string; last_message_at: string; brief: { title: string } | null; counterpart_role: 'Brand' | 'Creator' }
export type ChatMessage = { id: string; sender_profile_id: string; body: string; created_at: string; mine: boolean }

export async function listMyInvitations(): Promise<{ data: Invitation[]; error?: string }> {
  const { supabase, userId, role } = await identity()
  if (!userId || role !== 'creator') return { data: [] }
  const { data, error } = await supabase.from('brief_shortlists')
    .select('id,status,created_at,brief:briefs(id,title,description,deliverable_type,style_tags,aspect_ratio,required_tools,required_skills,budget_min,budget_max,deadline_days,commercial_use)')
    .eq('creator_profile_id', userId).order('created_at', { ascending: false }).limit(100)
  if (error) return { data: [], error: error.message }
  const invitations = (data ?? []) as unknown as Invitation[]
  const acceptedBriefIds = invitations.filter((item) => item.status === 'accepted' && item.brief?.id).map((item) => item.brief!.id)
  const brandNames = new Map<string, string>()
  if (acceptedBriefIds.length) {
    const names = await supabase.rpc('get_visible_brief_brand_names', { brief_ids: acceptedBriefIds })
    if (names.error) return { data: [], error: names.error.message }
    for (const row of names.data ?? []) brandNames.set(row.brief_id, row.brand_name)
  }
  return { data: invitations.map((item) => ({
    ...item,
    brief: item.brief ? { ...item.brief, brand_name: item.status === 'accepted' ? brandNames.get(item.brief.id) ?? null : null } : null,
  })) }
}

export async function respondToInvitation(invitationId: string, decision: 'accepted' | 'declined'): Promise<{ conversationId?: string; error?: string }> {
  if (!UUID_RE.test(invitationId) || !['accepted', 'declined'].includes(decision)) return { error: 'Invalid invitation.' }
  const { supabase, userId, role } = await identity()
  if (!userId || role !== 'creator') return { error: 'Sign in with a creator account to respond.' }
  const { data, error } = await supabase.rpc('respond_to_invitation', { invitation_id: invitationId, decision })
  if (error) return { error: error.message }
  revalidatePath('/invitations'); revalidatePath('/messages'); revalidatePath('/briefs')
  return { ...(typeof data === 'string' ? { conversationId: data } : {}) }
}

export async function listMyNotifications(): Promise<{ data: NotificationItem[]; unread: number; error?: string }> {
  const { supabase, userId } = await identity()
  if (!userId) return { data: [], unread: 0 }
  const { data, error } = await supabase.from('notifications')
    .select('id,type,title,body,href,read_at,created_at').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(20)
  if (error) return { data: [], unread: 0, error: error.message }
  const rows = (data ?? []) as NotificationItem[]
  return { data: rows, unread: rows.filter((row) => !row.read_at).length }
}

export async function markNotificationRead(notificationId: string): Promise<{ error?: string }> {
  if (!UUID_RE.test(notificationId)) return { error: 'Invalid notification.' }
  const { supabase, userId } = await identity()
  if (!userId) return { error: 'Sign in first.' }
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() })
    .eq('id', notificationId).eq('user_id', userId)
  return error ? { error: error.message } : {}
}

export async function markAllNotificationsRead(): Promise<{ error?: string }> {
  const { supabase, userId } = await identity()
  if (!userId) return { error: 'Sign in first.' }
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() })
    .eq('user_id', userId).is('read_at', null)
  return error ? { error: error.message } : {}
}

export async function listMyConversations(): Promise<{ data: ConversationItem[]; error?: string }> {
  const { supabase, userId, role } = await identity()
  if (!userId || (role !== 'brand' && role !== 'creator')) return { data: [] }
  const { data, error } = await supabase.from('conversations')
    .select('id,brief_id,created_at,last_message_at,brief:briefs(title)')
    .order('last_message_at', { ascending: false }).limit(100)
  if (error) return { data: [], error: error.message }
  return { data: (data ?? []).map((row: any) => ({
    id: row.id, brief_id: row.brief_id, created_at: row.created_at, last_message_at: row.last_message_at,
    brief: Array.isArray(row.brief) ? row.brief[0] ?? null : row.brief,
    counterpart_role: role === 'brand' ? 'Creator' : 'Brand',
  })) as ConversationItem[] }
}

export async function getConversation(conversationId: string): Promise<{ data: { conversation: ConversationItem; messages: ChatMessage[] } | null; error?: string }> {
  if (!UUID_RE.test(conversationId)) return { data: null, error: 'Invalid conversation.' }
  const { supabase, userId, role } = await identity()
  if (!userId || (role !== 'brand' && role !== 'creator')) return { data: null, error: 'Sign in to view messages.' }
  const { data: row, error } = await supabase.from('conversations')
    .select('id,brief_id,created_at,last_message_at,brief:briefs(title)')
    .eq('id', conversationId).maybeSingle()
  if (error || !row) return { data: null, error: error?.message ?? 'Conversation not found.' }
  const { data: rows, error: messagesError } = await supabase.from('messages')
    .select('id,sender_profile_id,body,created_at').eq('conversation_id', conversationId)
    .order('created_at', { ascending: true }).limit(500)
  if (messagesError) return { data: null, error: messagesError.message }
  const brief = Array.isArray((row as any).brief) ? (row as any).brief[0] ?? null : (row as any).brief
  return { data: {
    conversation: { id: row.id, brief_id: row.brief_id, created_at: row.created_at, last_message_at: row.last_message_at, brief, counterpart_role: role === 'brand' ? 'Creator' : 'Brand' },
    messages: (rows ?? []).map((message) => ({ ...message, mine: message.sender_profile_id === userId })) as ChatMessage[],
  } }
}

export async function sendMessage(conversationId: string, body: string): Promise<{ error?: string }> {
  if (!UUID_RE.test(conversationId)) return { error: 'Invalid conversation.' }
  const clean = body.trim()
  if (!clean || clean.length > 2000) return { error: 'Messages must contain 1 to 2000 characters.' }
  const { supabase, userId, role } = await identity()
  if (!userId || (role !== 'brand' && role !== 'creator')) return { error: 'Sign in to send messages.' }
  const { error } = await supabase.rpc('send_conversation_message', { target_conversation_id: conversationId, message_body: clean })
  if (error) return { error: error.message }
  revalidatePath('/messages'); revalidatePath(`/messages/${conversationId}`)
  return {}
}
