import { createClient } from '@/lib/supabase/server'
import type { CreatorLink } from '@/lib/links'

export type StudioData = {
  ready: boolean // false until the Step 7a SQL has been run in Supabase
  username: string | null
  headline: string
  bio: string
  changedAt: string | null
  links: CreatorLink[]
}

export async function getStudioData(userId: string): Promise<StudioData> {
  const supabase = await createClient()

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('username, headline, bio, username_changed_at')
    .eq('id', userId)
    .single()

  if (error || !profile) {
    return { ready: false, username: null, headline: '', bio: '', changedAt: null, links: [] }
  }

  const { data: links } = await supabase
    .from('creator_links')
    .select('id, kind, label, url')
    .eq('profile_id', userId)
    .order('created_at', { ascending: true })

  return {
    ready: true,
    username: profile.username ?? null,
    headline: profile.headline ?? '',
    bio: profile.bio ?? '',
    changedAt: profile.username_changed_at ?? null,
    links: (links ?? []) as CreatorLink[],
  }
}

// Quietly returns false if the new columns do not exist yet
export async function hasUsername(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('profiles').select('username').eq('id', userId).single()
  return !error && Boolean(data?.username)
}
