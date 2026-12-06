import { timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (!cronSecret || !serviceKey || !supabaseUrl) {
    return NextResponse.json({ error: 'Deletion processor is not configured.' }, { status: 503 })
  }
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const expectedBytes = Buffer.from(cronSecret)
  const suppliedBytes = Buffer.from(supplied)
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const { data: due, error: claimError } = await adminClient.rpc('claim_due_account_deletions')
  if (claimError) return NextResponse.json({ error: claimError.message }, { status: 500 })

  const results: { requestId: string; status: 'deleted' | 'retry'; error?: string }[] = []
  for (const item of (due ?? []) as { request_id: string; target_auth_user_id: string }[]) {
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(item.target_auth_user_id)
    const alreadyDeleted = deleteError?.status === 404 || deleteError?.code === 'user_not_found'
    if (deleteError && !alreadyDeleted) {
      await adminClient.from('account_deletion_requests')
        .update({ status: 'scheduled', processing_started_at: null, last_error: deleteError.message.slice(0, 1000) })
        .eq('id', item.request_id)
      results.push({ requestId: item.request_id, status: 'retry', error: deleteError.message })
      continue
    }
    const { error: finalizeError } = await adminClient.from('account_deletion_requests')
      .update({ status: 'completed', processed_at: new Date().toISOString(), processing_started_at: null, last_error: '' })
      .eq('id', item.request_id)
    if (finalizeError) {
      results.push({ requestId: item.request_id, status: 'retry', error: `Auth user deleted; request finalization failed: ${finalizeError.message}` })
      continue
    }
    results.push({ requestId: item.request_id, status: 'deleted' })
  }

  return NextResponse.json({ processed: results.length, results })
}
