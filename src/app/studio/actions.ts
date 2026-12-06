'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { findContactDetails, validateLink } from '@/lib/links'

export type StudioState = { error?: string; message?: string } | null

async function currentUserId() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const id = data?.claims?.sub
  if (typeof id !== 'string') return { supabase, userId: null }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  return { supabase, userId: profile?.role === 'creator' ? id : null }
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

export async function requestCreatorVerification(note: string) {
  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role !== 'creator') return { error: 'Only creator accounts can request verification.' }
  const { error } = await supabase.rpc('request_creator_verification', { request_note: note.slice(0, 1000) })
  if (error) return { error: error.message }
  revalidatePath('/studio')
  return { success: true }
}

export async function removeLink(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!id) return
  const { supabase, userId } = await currentUserId()
  if (!userId) return

  await supabase.from('creator_links').delete().eq('id', id)
  revalidatePath('/studio')
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MEDIA_TYPES = ['image', 'video', 'animation', 'audio', 'prompt-pack'] as const
const ASPECT_RATIOS = ['1:1', '4:5', '9:16', '16:9', '21:9'] as const
const LICENSE_TYPES = ['commercial-safe', 'own-trained', 'open-source', 'non-commercial'] as const
const TOOLS = ['Midjourney', 'Stable Diffusion', 'ComfyUI', 'Runway Gen-3', 'Pika Labs', 'ElevenLabs', 'Suno', 'AnimateDiff', 'Claude 3.5', 'ChatGPT', 'Flux.1', 'ControlNet']

export async function setCreatorPublished(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const published = formData.get('published') === 'true'
  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }

  const { data: profile } = await supabase.from('profiles').select('role, username, headline').eq('id', userId).maybeSingle()
  if (profile?.role !== 'creator') return { error: 'Only creator accounts can publish a creator profile.' }
  if (published && (!profile.username || !profile.headline?.trim())) {
    return { error: 'Add your username and headline before publishing your profile.' }
  }
  const { data: updated, error } = await supabase.from('creator_public_profiles')
    .update({ is_published: published, updated_at: new Date().toISOString() })
    .eq('profile_id', userId)
    .select('profile_id')
    .maybeSingle()
  if (error) return { error: error.message }
  if (!updated) return { error: 'Your public creator profile is not initialized yet. Save your username again, then refresh Studio.' }
  revalidatePath('/studio')
  revalidatePath('/discover')
  revalidatePath(`/creator/${userId}`)
  return { message: published ? 'Your creator profile is now public.' : 'Your creator profile is now hidden.' }
}

export async function addPortfolioItem(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const title = String(formData.get('title') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const mediaType = String(formData.get('mediaType') ?? '')
  const mediaUrl = String(formData.get('mediaUrl') ?? '').trim()
  const aspectRatio = String(formData.get('aspectRatio') ?? '')
  const licenseType = String(formData.get('licenseType') ?? '')
  const toolsUsed = String(formData.get('toolsUsed') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
  const modelCheckpoint = String(formData.get('modelCheckpoint') ?? '').trim()
  const seedRaw = String(formData.get('seed') ?? '').trim()
  const seed = seedRaw === '' ? 0 : Number(seedRaw)
  const sampler = String(formData.get('sampler') ?? '').trim()
  const stepsRaw = String(formData.get('steps') ?? '').trim()
  const cfgRaw = String(formData.get('cfgScale') ?? '').trim()
  const promptSnippet = String(formData.get('promptSnippet') ?? '').trim()
  const negativePromptSnippet = String(formData.get('negativePromptSnippet') ?? '').trim()
  const loras = String(formData.get('loras') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
  const controlNets = String(formData.get('controlNets') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
  const steps = stepsRaw === '' ? undefined : Number(stepsRaw)
  const cfgScale = cfgRaw === '' ? undefined : Number(cfgRaw)

  if (title.length < 1 || title.length > 120) return { error: 'Title must be between 1 and 120 characters.' }
  if (description.length > 2000) return { error: 'Description must be 2,000 characters or fewer.' }
  if (!MEDIA_TYPES.includes(mediaType as typeof MEDIA_TYPES[number])) return { error: 'Choose a valid media type.' }
  if (!ASPECT_RATIOS.includes(aspectRatio as typeof ASPECT_RATIOS[number])) return { error: 'Choose a valid aspect ratio.' }
  if (!LICENSE_TYPES.includes(licenseType as typeof LICENSE_TYPES[number])) return { error: 'Choose a valid licence type.' }
  try {
    const parsed = new URL(mediaUrl)
    if (parsed.protocol !== 'https:') return { error: 'Media URL must use HTTPS.' }
  } catch { return { error: 'Enter a valid HTTPS media URL.' } }
  if (toolsUsed.some((tool) => !TOOLS.includes(tool))) return { error: 'One or more AI tools are not in the supported tool list.' }
  if (!Number.isFinite(seed) || seed < 0 || (steps !== undefined && (!Number.isInteger(steps) || steps < 1)) || (cfgScale !== undefined && (!Number.isFinite(cfgScale) || cfgScale < 0))) {
    return { error: 'Check the seed, steps and CFG values.' }
  }

  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role !== 'creator') return { error: 'Only creator accounts can add portfolio work.' }
  const { count, error: countError } = await supabase.from('portfolio_items').select('id', { count: 'exact', head: true }).eq('creator_profile_id', userId)
  if (countError) return { error: countError.message }
  if ((count ?? 0) >= 30) return { error: 'You can add up to 30 portfolio items.' }

  const commercialLicensed = formData.get('commercialLicensed') === 'on' && licenseType !== 'non-commercial'
  const workflow = {
    modelCheckpoint: modelCheckpoint || 'Not provided', seed,
    ...(sampler ? { sampler } : {}), ...(steps !== undefined ? { steps } : {}),
    ...(cfgScale !== undefined ? { cfgScale } : {}),
    ...(loras.length ? { loras } : {}), ...(controlNets.length ? { controlNets } : {}),
    promptSnippet, ...(negativePromptSnippet ? { negativePromptSnippet } : {}),
    revisionReady: formData.get('revisionReady') === 'on',
  }
  const { error } = await supabase.from('portfolio_items').insert({
    creator_profile_id: userId, title, description, media_type: mediaType,
    media_url: mediaUrl, aspect_ratio: aspectRatio, tools_used: toolsUsed,
    workflow, commercial_licensed: commercialLicensed, license_type: licenseType,
  })
  if (error) return { error: error.message }
  revalidatePath('/studio')
  revalidatePath('/discover')
  revalidatePath(`/creator/${userId}`)
  return { message: 'Portfolio item added.' }
}

export async function deletePortfolioItem(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  if (!UUID_RE.test(id)) return
  const { supabase, userId } = await currentUserId()
  if (!userId) return
  await supabase.from('portfolio_items').delete().eq('id', id).eq('creator_profile_id', userId)
  revalidatePath('/studio')
  revalidatePath('/discover')
  revalidatePath(`/creator/${userId}`)
}

export async function saveCreatorDetails(_prev: StudioState, formData: FormData): Promise<StudioState> {
  const experienceLevels = ['Beginner', 'Intermediate', 'Pro', 'Studio'] as const
  const mediaTypes = ['image', 'video', 'animation', 'audio', 'prompt-pack'] as const
  const skills = ['Character Consistency', 'Product Photography', 'Motion Design', 'Lip Sync', 'Voice Cloning', 'Music Composition', 'Storyboarding', 'Prompt Engineering', 'Upscaling & Retouching', 'Brand Styling']
  const specializations = ['Product Ads', 'Fashion & Lifestyle', 'Character Design', 'Animation & Motion', 'Music & Voice', 'Social Media Content', 'Film & Storytelling']
  const tools = ['Midjourney', 'Stable Diffusion', 'ComfyUI', 'Runway Gen-3', 'Pika Labs', 'ElevenLabs', 'Suno', 'AnimateDiff', 'Claude 3.5', 'ChatGPT', 'Flux.1', 'ControlNet']
  const experienceLevel = String(formData.get('experienceLevel') ?? '')
  const toolsUsed = formData.getAll('toolsUsed').map(String)
  const creatorSkills = formData.getAll('skills').map(String)
  const creatorSpecializations = formData.getAll('specializations').map(String)
  const contentTypes = formData.getAll('contentTypes').map(String)
  const hourlyRate = Number(formData.get('hourlyRate'))
  const turnaroundDays = Number(formData.get('turnaroundDays'))

  if (!experienceLevels.includes(experienceLevel as typeof experienceLevels[number])) return { error: 'Choose a valid experience level.' }
  if (toolsUsed.some((value) => !tools.includes(value)) || creatorSkills.some((value) => !skills.includes(value)) || creatorSpecializations.some((value) => !specializations.includes(value)) || contentTypes.some((value) => !mediaTypes.includes(value as typeof mediaTypes[number]))) {
    return { error: 'One or more selected profile options are invalid.' }
  }
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0 || !Number.isInteger(turnaroundDays) || turnaroundDays < 0) {
    return { error: 'Enter a valid hourly rate and turnaround time.' }
  }

  const { supabase, userId } = await currentUserId()
  if (!userId) return { error: 'Please sign in first.' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role !== 'creator') return { error: 'Only creator accounts can edit marketplace details.' }
  const { data, error } = await supabase.from('creator_public_profiles').update({
    experience_level: experienceLevel,
    tools_used: toolsUsed,
    skills: creatorSkills,
    specializations: creatorSpecializations,
    content_types: contentTypes,
    hourly_rate: hourlyRate,
    turnaround_days: turnaroundDays,
    updated_at: new Date().toISOString(),
  }).eq('profile_id', userId).select('profile_id').maybeSingle()
  if (error) return { error: error.message }
  if (!data) return { error: 'Your creator profile is not initialized yet. Save your username again, then refresh Studio.' }
  revalidatePath('/studio')
  revalidatePath('/discover')
  revalidatePath(`/creator/${userId}`)
  return { message: 'Marketplace details saved.' }
}
