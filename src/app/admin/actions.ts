'use server'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { requireRole, type CurrentUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function reviewVerification(requestId: string, decision: 'approved' | 'rejected', note: string) {
  await requireRole(['admin'])
  if (!UUID_RE.test(requestId)) return { error: 'Invalid verification request.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_review_verification', {
    request_id: requestId, decision, decision_note: note.slice(0, 1000),
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  return { success: true }
}

export async function reviewReport(reportId: string, decision: 'reviewing' | 'resolved' | 'dismissed', note: string) {
  await requireRole(['admin'])
  if (!UUID_RE.test(reportId)) return { error: 'Invalid report.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_review_report', {
    report_id: reportId, decision, decision_note: note.slice(0, 1000),
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  return { success: true }
}

export async function applyAccountAction(
  targetProfileId: string,
  action: 'warn' | 'suspend' | 'temporary_ban' | 'restore',
  reason: string,
  durationHours?: number,
) {
  await requireRole(['admin'])
  if (!UUID_RE.test(targetProfileId)) return { error: 'Invalid account.' }
  if (reason.trim().length < 3) return { error: 'Enter a reason with at least 3 characters.' }
  if (action === 'temporary_ban' && (!Number.isInteger(durationHours) || !durationHours || durationHours < 1 || durationHours > 8760)) {
    return { error: 'Choose a ban duration between 1 hour and 365 days.' }
  }
  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_apply_account_action', {
    target_profile_id: targetProfileId,
    moderation_action: action,
    action_reason: reason.trim().slice(0, 1000),
    duration_hours: action === 'temporary_ban' ? durationHours : null,
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  revalidatePath('/')
  return { success: true }
}

async function verifyAdminPassword(password: string): Promise<{ error: string } | { admin: CurrentUser }> {
  const admin = await requireRole(['admin'])
  if (!admin.email) return { error: 'Your admin account has no email address. Contact support.' }
  if (!password || password.length > 256) return { error: 'Enter your admin password.' }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return { error: 'Supabase authentication is not configured.' }

  const verifier = createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const { data, error } = await verifier.auth.signInWithPassword({ email: admin.email, password })
  if (error || data.user?.id !== admin.id) return { error: 'Password verification failed. Check your admin password.' }
  return { admin }
}

export async function scheduleAccountDeletion(
  targetProfileId: string,
  reason: string,
  password: string,
  confirmation: string,
) {
  if (!UUID_RE.test(targetProfileId)) return { error: 'Invalid account.' }
  if (confirmation.trim() !== 'DELETE') return { error: 'Type DELETE exactly to confirm.' }
  const verified = await verifyAdminPassword(password)
  if ('error' in verified) return { error: verified.error }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_schedule_account_deletion', {
    target_profile_id: targetProfileId,
    deletion_reason: reason.trim().slice(0, 1000),
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  return { success: true, scheduledFor: Array.isArray(data) ? data[0]?.scheduled_for : null }
}

export async function cancelAccountDeletion(requestId: string, reason: string) {
  await requireRole(['admin'])
  if (!UUID_RE.test(requestId)) return { error: 'Invalid deletion request.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('admin_cancel_account_deletion', {
    deletion_request_id: requestId,
    cancellation_reason: reason.trim().slice(0, 1000),
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  revalidatePath('/')
  return { success: true }
}


export async function sendAdminAnnouncement(input: {
  title: string
  body: string
  audienceRole: 'all' | 'creator' | 'brand'
  verifiedOnly: boolean
  publishedOnly: boolean
}) {
  await requireRole(['admin'])
  const title = input.title.trim()
  const body = input.body.trim()
  if (title.length < 3 || title.length > 120) return { error: 'Title must contain 3 to 120 characters.' }
  if (body.length < 3 || body.length > 500) return { error: 'Message must contain 3 to 500 characters.' }
  if (!['all', 'creator', 'brand'].includes(input.audienceRole)) return { error: 'Choose a valid audience.' }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_send_announcement', {
    target_role: input.audienceRole,
    verified_only: input.verifiedOnly,
    published_only: input.publishedOnly,
    message_title: title,
    message_body: body,
  })
  if (error) return { error: error.message }
  revalidatePath('/admin')
  return { success: true, recipientCount: Number(data ?? 0) }
}
