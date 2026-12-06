'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'


export async function getWorkspaceRole(): Promise<'brand' | 'creator' | 'admin' | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (error || typeof userId !== 'string') return null
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  return profile?.role === 'brand' || profile?.role === 'creator' || profile?.role === 'admin' ? profile.role : null
}

async function getBrandClient() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (error || typeof userId !== 'string') return { supabase, userId: null }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role !== 'brand') return { supabase, userId: null }
  return { supabase, userId }
}

export async function listSavedCreatorIds(): Promise<{ data: string[]; error?: string }> {
  const { supabase, userId } = await getBrandClient()
  if (!userId) return { data: [] }
  const { data, error } = await supabase.from('saved_creators').select('creator_profile_id').eq('brand_profile_id', userId)
  if (error) return { data: [], error: error.message }
  return { data: (data ?? []).map((row) => row.creator_profile_id) }
}

export async function toggleSavedCreator(creatorId: string, shouldSave: boolean): Promise<{ error?: string }> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(creatorId)) {
    return { error: 'Only published creator profiles can be saved.' }
  }
  const { supabase, userId } = await getBrandClient()
  if (!userId) return { error: 'Sign in with a brand account to save creators.' }

  if (shouldSave) {
    const { error } = await supabase.from('saved_creators').upsert(
      { brand_profile_id: userId, creator_profile_id: creatorId },
      { onConflict: 'brand_profile_id,creator_profile_id', ignoreDuplicates: true },
    )
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase.from('saved_creators')
      .delete().eq('brand_profile_id', userId).eq('creator_profile_id', creatorId)
    if (error) return { error: error.message }
  }
  revalidatePath('/')
  revalidatePath('/discover')
  return {}
}

export async function clearSavedCreators(): Promise<{ error?: string }> {
  const { supabase, userId } = await getBrandClient()
  if (!userId) return { error: 'Sign in with a brand account first.' }
  const { error } = await supabase.from('saved_creators').delete().eq('brand_profile_id', userId)
  if (error) return { error: error.message }
  revalidatePath('/')
  revalidatePath('/discover')
  return {}
}
