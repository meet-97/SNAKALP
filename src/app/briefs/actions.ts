'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { BriefDraft, BriefStatus, ProjectBrief } from '@/types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const BRIEF_STATUSES: BriefStatus[] = ['open', 'shortlisted', 'in_progress', 'revision', 'delivered']

type DbBrief = {
  id: string
  brand_profile_id: string
  brand_name?: string | null
  title: string
  description: string
  deliverable_type: BriefDraft['deliverableType']
  style_tags: BriefDraft['styleTags']
  aspect_ratio: BriefDraft['aspectRatio']
  required_tools: BriefDraft['requiredTools']
  required_skills: BriefDraft['requiredSkills']
  budget_min: number | string
  budget_max: number | string
  deadline_days: number
  commercial_use: BriefDraft['commercialUse']
  status: BriefStatus
  assigned_creator_profile_id: string | null
  created_at: string
}

async function getIdentity() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (error || typeof userId !== 'string') return { supabase, userId: null, role: null, companyName: null }
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, company_name')
    .eq('id', userId)
    .maybeSingle()
  return {
    supabase,
    userId,
    role: (profile?.role as string | null) ?? null,
    companyName: (profile?.company_name as string | null) ?? null,
  }
}

function mapBrief(row: DbBrief, shortlistRows: { creator_profile_id: string; status?: string }[], fallbackBrand: string): ProjectBrief {
  return {
    id: row.id,
    brandName: row.brand_name || fallbackBrand || 'Brand',
    title: row.title,
    description: row.description,
    deliverableType: row.deliverable_type,
    styleTags: row.style_tags ?? [],
    aspectRatio: row.aspect_ratio,
    requiredTools: row.required_tools ?? [],
    requiredSkills: row.required_skills ?? [],
    budgetMin: Number(row.budget_min),
    budgetMax: Number(row.budget_max),
    deadlineDays: row.deadline_days,
    commercialUse: row.commercial_use,
    status: row.status,
    shortlistedCreatorIds: shortlistRows.map((item) => item.creator_profile_id),
    acceptedCreatorIds: shortlistRows.filter((item) => item.status === 'accepted').map((item) => item.creator_profile_id),
    ...(row.assigned_creator_profile_id ? { assignedCreatorId: row.assigned_creator_profile_id } : {}),
    createdAt: row.created_at,
  }
}

export async function listMyBriefs(): Promise<{ data: ProjectBrief[]; error?: string }> {
  const { supabase, userId, role, companyName } = await getIdentity()
  if (!userId || role !== 'brand') return { data: [] }

  const { data: rows, error } = await supabase
    .from('briefs')
    .select('id, brand_profile_id, title, description, deliverable_type, style_tags, aspect_ratio, required_tools, required_skills, budget_min, budget_max, deadline_days, commercial_use, status, assigned_creator_profile_id, created_at')
    .eq('brand_profile_id', userId)
    .order('created_at', { ascending: false })
  if (error) return { data: [], error: error.message }
  const ids = (rows ?? []).map((row) => row.id)
  let shortlistRows: { brief_id: string; creator_profile_id: string; status: string }[] = []
  if (ids.length) {
    const result = await supabase
      .from('brief_shortlists')
      .select('brief_id, creator_profile_id, status')
      .in('brief_id', ids)
    if (result.error) return { data: [], error: result.error.message }
    shortlistRows = result.data ?? []
  }
  const names = ids.length
    ? await supabase.rpc('get_visible_brief_brand_names', { brief_ids: ids })
    : { data: [], error: null }
  if (names.error) return { data: [], error: names.error.message }
  const brandNames = new Map<string, string>((names.data ?? []).map((item: { brief_id: string; brand_name: string }) => [item.brief_id, item.brand_name]))
  return {
    data: (rows ?? []).map((row) => mapBrief(
      { ...row, brand_name: brandNames.get(row.id) ?? companyName ?? 'Your brand' } as DbBrief,
      shortlistRows.filter((item) => item.brief_id === row.id),
      companyName ?? 'Your brand'
    )),
  }
}

export async function createBrief(draft: BriefDraft): Promise<{ data?: ProjectBrief; error?: string }> {
  const { supabase, userId, role, companyName } = await getIdentity()
  if (!userId) return { error: 'Please sign in to post a brief.' }
  if (role !== 'brand') return { error: 'Only brand accounts can post briefs.' }
  if (draft.title.trim().length < 3 || draft.description.trim().length < 20) return { error: 'Please complete the brief title and description.' }
  if (draft.budgetMin < 0 || draft.budgetMax < draft.budgetMin || draft.deadlineDays < 1) return { error: 'Check the budget and deadline values.' }

  const insert = {
    brand_profile_id: userId,
    brand_name: draft.brandName.trim() || companyName || 'Brand',
    title: draft.title.trim(),
    description: draft.description.trim(),
    deliverable_type: draft.deliverableType,
    style_tags: draft.styleTags,
    aspect_ratio: draft.aspectRatio,
    required_tools: draft.requiredTools,
    required_skills: draft.requiredSkills,
    budget_min: draft.budgetMin,
    budget_max: draft.budgetMax,
    deadline_days: draft.deadlineDays,
    commercial_use: draft.commercialUse,
    status: 'open',
  }
  const { data: row, error } = await supabase.from('briefs').insert(insert).select('id, brand_profile_id, title, description, deliverable_type, style_tags, aspect_ratio, required_tools, required_skills, budget_min, budget_max, deadline_days, commercial_use, status, assigned_creator_profile_id, created_at').single()
  if (error || !row) return { error: error?.message ?? 'Could not create the brief.' }
  revalidatePath('/briefs')
  return { data: mapBrief(row as DbBrief, [], insert.brand_name) }
}

export async function addCreatorToBrief(briefId: string, creatorId: string): Promise<{ error?: string }> {
  if (!UUID_RE.test(briefId) || !UUID_RE.test(creatorId)) {
    return { error: 'This creator is still sample data. Live shortlisting requires a published creator profile.' }
  }
  const { supabase, userId, role } = await getIdentity()
  if (!userId) return { error: 'Sign in to shortlist a creator.' }
  if (role !== 'brand') return { error: 'Only brands can shortlist creators.' }
  const { data: creator, error: creatorError } = await supabase.from('creator_public_profiles')
    .select('profile_id').eq('profile_id', creatorId).eq('is_published', true).maybeSingle()
  if (creatorError || !creator) return { error: 'This creator profile is not currently published.' }
  const { error } = await supabase.from('brief_shortlists').insert({ brief_id: briefId, creator_profile_id: creatorId })
  if (error) {
    if (error.code === '23505') return { error: 'This creator is already shortlisted for this brief.' }
    return { error: error.message }
  }
  await supabase.from('briefs').update({ status: 'shortlisted' }).eq('id', briefId).eq('status', 'open')
  revalidatePath('/briefs')
  return {}
}

export async function assignBriefCreator(briefId: string, creatorId: string): Promise<{ error?: string }> {
  if (!UUID_RE.test(briefId) || !UUID_RE.test(creatorId)) return { error: 'Live assignment requires a real creator profile, not sample data.' }
  const { supabase, userId, role } = await getIdentity()
  if (!userId) return { error: 'Sign in first.' }
  if (role !== 'brand') return { error: 'Only brands can assign creators.' }
  const { data: invitation, error: inviteError } = await supabase
    .from('brief_shortlists').select('id, status').eq('brief_id', briefId).eq('creator_profile_id', creatorId).maybeSingle()
  if (inviteError || !invitation) return { error: 'Shortlist this creator before assigning them.' }
  if (invitation.status !== 'accepted') return { error: 'The creator must accept the invitation before you can assign the project.' }
  const { error } = await supabase.from('briefs')
    .update({ assigned_creator_profile_id: creatorId, status: 'in_progress' })
    .eq('id', briefId).eq('brand_profile_id', userId)
  if (error) return { error: error.message }
  revalidatePath('/briefs')
  return {}
}

export async function updateBriefStatus(briefId: string, status: BriefStatus): Promise<{ error?: string }> {
  if (!UUID_RE.test(briefId) || !BRIEF_STATUSES.includes(status)) return { error: 'Invalid brief or status.' }
  const { supabase, userId, role } = await getIdentity()
  if (!userId) return { error: 'Sign in first.' }
  if (role !== 'brand') return { error: 'Only brands can update brief status.' }
  const { error } = await supabase.from('briefs').update({ status }).eq('id', briefId).eq('brand_profile_id', userId)
  if (error) return { error: error.message }
  revalidatePath('/briefs')
  return {}
}
