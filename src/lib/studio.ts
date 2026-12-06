import { createClient } from '@/lib/supabase/server'
import type { CreatorLink } from '@/lib/links'
import type { AITool, ExperienceLevel, MediaType, PortfolioItem, Skill, Specialization } from '@/types'

export type StudioData = {
  ready: boolean
  username: string | null
  headline: string
  bio: string
  changedAt: string | null
  links: CreatorLink[]
  isPublished: boolean
  experienceLevel: ExperienceLevel
  toolsUsed: AITool[]
  skills: Skill[]
  specializations: Specialization[]
  contentTypes: MediaType[]
  hourlyRate: number
  turnaroundDays: number
  portfolio: PortfolioItem[]
}

export async function getStudioData(userId: string): Promise<StudioData> {
  const supabase = await createClient()
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('username, headline, bio, username_changed_at')
    .eq('id', userId)
    .single()

  if (error || !profile) {
    return { ready: false, username: null, headline: '', bio: '', changedAt: null, links: [], isPublished: false, experienceLevel: 'Beginner', toolsUsed: [], skills: [], specializations: [], contentTypes: [], hourlyRate: 0, turnaroundDays: 0, portfolio: [] }
  }

  const [linksResult, publicResult, portfolioResult] = await Promise.all([
    supabase.from('creator_links').select('id, kind, label, url').eq('profile_id', userId).order('created_at', { ascending: true }),
    supabase.from('creator_public_profiles').select('is_published, experience_level, tools_used, skills, specializations, content_types, hourly_rate, turnaround_days').eq('profile_id', userId).maybeSingle(),
    supabase.from('portfolio_items')
      .select('id, title, description, media_type, media_url, aspect_ratio, tools_used, workflow, commercial_licensed, license_type')
      .eq('creator_profile_id', userId).order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
  ])

  const portfolio = (portfolioResult.data ?? []).map((row) => {
    const raw = (row.workflow ?? {}) as Record<string, unknown>
    return {
      id: row.id, title: row.title, description: row.description ?? '',
      mediaType: row.media_type as PortfolioItem['mediaType'], mediaUrl: row.media_url,
      aspectRatio: row.aspect_ratio as PortfolioItem['aspectRatio'], toolsUsed: (row.tools_used ?? []) as PortfolioItem['toolsUsed'],
      workflow: {
        modelCheckpoint: typeof raw.modelCheckpoint === 'string' ? raw.modelCheckpoint : 'Not provided',
        seed: typeof raw.seed === 'number' ? raw.seed : 0,
        ...(typeof raw.sampler === 'string' ? { sampler: raw.sampler } : {}),
        ...(typeof raw.steps === 'number' ? { steps: raw.steps } : {}),
        ...(typeof raw.cfgScale === 'number' ? { cfgScale: raw.cfgScale } : {}),
        ...(Array.isArray(raw.loras) ? { loras: raw.loras as string[] } : {}),
        ...(Array.isArray(raw.controlNets) ? { controlNets: raw.controlNets as string[] } : {}),
        promptSnippet: typeof raw.promptSnippet === 'string' ? raw.promptSnippet : '',
        ...(typeof raw.negativePromptSnippet === 'string' ? { negativePromptSnippet: raw.negativePromptSnippet } : {}),
        revisionReady: raw.revisionReady === true,
      },
      commercialLicensed: row.license_type === 'non-commercial' ? false : row.commercial_licensed === true,
      licenseType: row.license_type as PortfolioItem['licenseType'],
    } satisfies PortfolioItem
  })

  return {
    ready: true,
    username: profile.username ?? null,
    headline: profile.headline ?? '',
    bio: profile.bio ?? '',
    changedAt: profile.username_changed_at ?? null,
    links: (linksResult.data ?? []) as CreatorLink[],
    isPublished: publicResult.data?.is_published === true,
    experienceLevel: (publicResult.data?.experience_level ?? 'Beginner') as ExperienceLevel,
    toolsUsed: (publicResult.data?.tools_used ?? []) as AITool[],
    skills: (publicResult.data?.skills ?? []) as Skill[],
    specializations: (publicResult.data?.specializations ?? []) as Specialization[],
    contentTypes: (publicResult.data?.content_types ?? []) as MediaType[],
    hourlyRate: Number(publicResult.data?.hourly_rate ?? 0),
    turnaroundDays: Number(publicResult.data?.turnaround_days ?? 0),
    portfolio,
  }
}

export async function hasUsername(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('profiles').select('username').eq('id', userId).single()
  return !error && Boolean(data?.username)
}
