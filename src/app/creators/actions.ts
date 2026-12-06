'use server'

import { createClient } from '@/lib/supabase/server'
import type { Creator, PortfolioItem, WorkflowMetadata } from '@/types'

type PublicProfileRow = {
  profile_id: string
  username: string
  headline: string | null
  bio: string | null
  avatar_url: string | null
  experience_level: Creator['experienceLevel'] | null
  tools_used: Creator['toolsUsed'] | null
  skills: Creator['skills'] | null
  specializations: Creator['specializations'] | null
  content_types: Creator['contentTypes'] | null
  hourly_rate: number | string | null
  turnaround_days: number | null
  tools_verified: boolean | null
  workflow_verified: boolean | null
  past_work_verified: boolean | null
  verification_status: string | null
  completed_projects: number | null
  rating: number | string | null
}

type PortfolioRow = {
  id: string
  creator_profile_id: string
  title: string
  description: string | null
  media_type: PortfolioItem['mediaType']
  media_url: string
  aspect_ratio: PortfolioItem['aspectRatio']
  tools_used: PortfolioItem['toolsUsed'] | null
  workflow: Record<string, unknown> | null
  commercial_licensed: boolean | null
  license_type: PortfolioItem['licenseType']
}

type LinkRow = { id: string; profile_id: string; kind: string; label: string; url: string }

function numberOr(value: number | string | null | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function mapPortfolio(row: PortfolioRow): PortfolioItem {
  const raw = row.workflow ?? {}
  const workflow: WorkflowMetadata = {
    modelCheckpoint: typeof raw.modelCheckpoint === 'string' ? raw.modelCheckpoint : 'Not provided',
    seed: numberOr(raw.seed as number | string | null, 0),
    ...(typeof raw.sampler === 'string' ? { sampler: raw.sampler } : {}),
    ...(typeof raw.steps === 'number' ? { steps: raw.steps } : {}),
    ...(typeof raw.cfgScale === 'number' ? { cfgScale: raw.cfgScale } : {}),
    ...(Array.isArray(raw.loras) ? { loras: raw.loras.filter((v): v is string => typeof v === 'string') } : {}),
    ...(Array.isArray(raw.controlNets) ? { controlNets: raw.controlNets.filter((v): v is string => typeof v === 'string') } : {}),
    promptSnippet: typeof raw.promptSnippet === 'string' ? raw.promptSnippet : '',
    ...(typeof raw.negativePromptSnippet === 'string' ? { negativePromptSnippet: raw.negativePromptSnippet } : {}),
    revisionReady: raw.revisionReady === true,
  }
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    mediaType: row.media_type,
    mediaUrl: row.media_url,
    aspectRatio: row.aspect_ratio,
    toolsUsed: row.tools_used ?? [],
    workflow,
    commercialLicensed: row.license_type === 'non-commercial' ? false : row.commercial_licensed === true,
    licenseType: row.license_type,
  }
}

function mapCreator(row: PublicProfileRow, work: PortfolioItem[], links: LinkRow[]): Creator {
  const handle = `@${row.username}`
  return {
    id: row.profile_id,
    // Public table only: never read profiles.display_name or auth.users.email here.
    name: handle,
    handle,
    avatarUrl: row.avatar_url ?? '',
    headline: row.headline ?? '',
    bio: row.bio ?? '',
    experienceLevel: row.experience_level ?? 'Beginner',
    toolsUsed: row.tools_used ?? [],
    skills: row.skills ?? [],
    specializations: row.specializations ?? [],
    contentTypes: row.content_types ?? [],
    hourlyRate: numberOr(row.hourly_rate, 0),
    turnaroundDays: row.turnaround_days ?? 0,
    rating: numberOr(row.rating, 0),
    completedProjects: row.completed_projects ?? 0,
    officiallyVerified: row.verification_status === 'approved',
    verification: {
      toolsVerified: row.tools_verified === true,
      workflowVerified: row.workflow_verified === true,
      pastWorkVerified: row.past_work_verified === true,
    },
    featuredWork: work,
    links: links.map(({ id, kind, label, url }) => ({ id, kind, label, url })),
  }
}

export async function listPublishedCreators(): Promise<{ data: Creator[]; error?: string }> {
  const supabase = await createClient()
  const { data: rawProfiles, error } = await supabase
    .from('creator_public_profiles')
    .select('profile_id, username, headline, bio, avatar_url, experience_level, tools_used, skills, specializations, content_types, hourly_rate, turnaround_days, tools_verified, workflow_verified, past_work_verified, verification_status, completed_projects, rating')
    .eq('is_published', true)
    .not('username', 'is', null)
    .order('rating', { ascending: false })
    .limit(100)

  if (error) return { data: [], error: error.message }
  const profiles = (rawProfiles ?? []) as unknown as PublicProfileRow[]
  if (!profiles.length) return { data: [] }

  const ids = profiles.map((profile) => profile.profile_id)
  const [workResult, linksResult] = await Promise.all([
    supabase.from('portfolio_items')
      .select('id, creator_profile_id, title, description, media_type, media_url, aspect_ratio, tools_used, workflow, commercial_licensed, license_type')
      .in('creator_profile_id', ids)
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(500),
    supabase.from('creator_links')
      .select('id, profile_id, kind, label, url')
      .in('profile_id', ids)
      .order('created_at', { ascending: true }),
  ])
  if (workResult.error) return { data: [], error: workResult.error.message }
  if (linksResult.error) return { data: [], error: linksResult.error.message }

  const works = (workResult.data ?? []) as unknown as PortfolioRow[]
  const links = (linksResult.data ?? []) as unknown as LinkRow[]
  return {
    data: profiles.map((profile) => mapCreator(
      profile,
      works.filter((item) => item.creator_profile_id === profile.profile_id).map(mapPortfolio),
      links.filter((link) => link.profile_id === profile.profile_id),
    )),
  }
}


export async function submitCreatorReport(targetProfileId: string, reason: string, details: string) {
  const supabase = await createClient()
  const { data, error: claimsError } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (claimsError || typeof userId !== 'string') return { error: 'Please sign in before reporting a profile.' }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetProfileId)) return { error: 'Invalid creator profile.' }
  if (targetProfileId === userId) return { error: 'You cannot report your own profile.' }
  if (reason.trim().length < 3) return { error: 'Choose a clear report reason.' }
  const { error } = await supabase.rpc('submit_content_report', {
    target_profile_id: targetProfileId,
    report_reason: reason.trim().slice(0, 120),
    report_details: details.trim().slice(0, 2000),
  })
  if (error) return { error: error.message }
  return { success: true }
}
