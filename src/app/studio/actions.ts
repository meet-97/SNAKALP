'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { findContactDetails, validateLink } from '@/lib/links'

export type StudioState = { error?: string; message?: string } | null

async function currentUserId() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return { supabase, userId: data?.claims?.sub ?? null }
}

export async function saveUsername(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const username = String(formData.get('username') ?? '').trim()
  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }

  // The database checks the rules (format, uniqueness, real-name privacy, 30-day limit)
  const { error } = await supabase.rpc('set_my_username', { new_username: username })
  if (error) return { error: error.message }

  revalidatePath('/studio')
  return { message: 'Username saved. This is the only name brands will see.' }
}

export async function saveProfileBasics(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const headline = String(formData.get('headline') ?? '').trim()
  const bio = String(formData.get('bio') ?? '').trim()

  if (headline.length > 90) return { error: 'Keep the headline under 90 characters.' }
  if (bio.length > 600) return { error: 'Keep the bio under 600 characters.' }
  const problem = findContactDetails(headline) ?? findContactDetails(bio)
  if (problem) return { error: problem }

  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }

  const { error } = await supabase
    .from('profiles')
    .update({ headline: headline || null, bio: bio || null })
    .eq('id', userId)
  if (error) return { error: 'Could not save. Please try again.' }

  revalidatePath('/studio')
  return { message: 'Profile saved.' }
}

export async function addLink(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const check = validateLink(
    String(formData.get('kind') ?? ''),
    String(formData.get('label') ?? ''),
    String(formData.get('url') ?? '')
  )
  if (!check.ok) return { error: check.error }

  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }

  const { error } = await supabase.from('creator_links').insert({
    profile_id: userId,
    kind: String(formData.get('kind')),
    label: check.label,
    url: check.url,
  })
  if (error) return { error: error.message.includes('6 links') ? 'You can add up to 6 links.' : 'Could not add that link.' }

  revalidatePath('/studio')
  return { message: 'Link added.' }
}

export async function removeLink(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) return
  const { supabase, userId } = await currentUserId()
  if (!userId) return

  await supabase.from('creator_links').delete().eq('id', id)
  revalidatePath('/studio')
}
