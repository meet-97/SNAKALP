'use client'

import { useActionState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { saveCreatorDetails, type StudioState } from '@/app/studio/actions'
import { ALL_EXPERIENCE_LEVELS, ALL_MEDIA_TYPES, ALL_SKILLS, ALL_SPECIALIZATIONS, ALL_TOOLS } from '@/data/options'
import type { AITool, ExperienceLevel, MediaType, Skill, Specialization } from '@/types'

const field = 'w-full rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-lime/60'

function MultiSelect<T extends string>({ label, name, options, values }: {
  label: string
  name: string
  options: readonly T[]
  values: T[]
}) {
  return <label className="block text-xs text-muted">{label}
    <select name={name} multiple defaultValue={values} size={Math.min(Math.max(options.length, 3), 6)} className={`${field} mt-1`}>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
    <span className="mt-1 block text-[10px] text-muted/80">Use Ctrl (Windows) or Cmd (Mac) to select multiple.</span>
  </label>
}

function Feedback({ state }: { state: StudioState }) {
  if (state?.error) return <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{state.error}</p>
  if (state?.message) return <p role="status" className="rounded-xl bg-lime/50 px-3 py-2 text-xs text-ink">{state.message}</p>
  return null
}

export default function CreatorMarketplaceSettings({
  experienceLevel, toolsUsed, skills, specializations, contentTypes, hourlyRate, turnaroundDays,
}: {
  experienceLevel: ExperienceLevel
  toolsUsed: AITool[]
  skills: Skill[]
  specializations: Specialization[]
  contentTypes: MediaType[]
  hourlyRate: number
  turnaroundDays: number
}) {
  const [state, action, pending] = useActionState(saveCreatorDetails, null)
  return <form action={action} className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block text-xs text-muted">Experience level<select name="experienceLevel" defaultValue={experienceLevel} className={`${field} mt-1`}>{ALL_EXPERIENCE_LEVELS.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="block text-xs text-muted">Hourly starting rate (₹)<input name="hourlyRate" type="number" min="0" step="1" required defaultValue={hourlyRate} className={`${field} mt-1`} /></label>
      <label className="block text-xs text-muted">Turnaround (days)<input name="turnaroundDays" type="number" min="0" step="1" required defaultValue={turnaroundDays} className={`${field} mt-1`} /></label>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <MultiSelect label="AI tools" name="toolsUsed" options={ALL_TOOLS} values={toolsUsed} />
      <MultiSelect label="Skills" name="skills" options={ALL_SKILLS} values={skills} />
      <MultiSelect label="Specializations" name="specializations" options={ALL_SPECIALIZATIONS} values={specializations} />
      <MultiSelect label="Content types" name="contentTypes" options={ALL_MEDIA_TYPES} values={contentTypes} />
    </div>
    <Feedback state={state} />
    <button type="submit" disabled={pending} className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-vermilion disabled:opacity-40">
      {pending ? <><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Saving…</> : <><Save className="mr-2 inline h-4 w-4" />Save marketplace details</>}
    </button>
  </form>
}
