'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import { addPortfolioItem, deletePortfolioItem, setCreatorPublished, type StudioState } from '@/app/studio/actions'
import type { PortfolioItem } from '@/types'
import { ALL_ASPECT_RATIOS, ALL_MEDIA_TYPES, ALL_TOOLS, LICENSE_TYPE_LABELS, MEDIA_TYPE_LABELS } from '@/data/options'

const field = 'w-full rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-lime/60'

function Feedback({ state }: { state: StudioState }) {
  if (state?.error) return <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{state.error}</p>
  if (state?.message) return <p role="status" className="rounded-xl bg-lime/50 px-3 py-2 text-xs text-ink">{state.message}</p>
  return null
}

export default function PortfolioManager({ items, isPublished, hasUsername, hasHeadline }: {
  items: PortfolioItem[]
  isPublished: boolean
  hasUsername: boolean
  hasHeadline: boolean
}) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [addState, addAction, addPending] = useActionState(addPortfolioItem, null)
  const [publishState, publishAction, publishPending] = useActionState(setCreatorPublished, null)

  useEffect(() => {
    if (addState?.message) {
      formRef.current?.reset()
      router.refresh()
    }
  }, [addState, router])
  useEffect(() => {
    if (publishState?.message) router.refresh()
  }, [publishState, router])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink/10 bg-paper p-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Marketplace visibility</p>
          <p className="mt-1 text-sm">{isPublished ? 'Your profile is visible in Discover.' : 'Your profile is private and hidden from Discover.'}</p>
          {(!hasUsername || !hasHeadline) && <p className="mt-1 text-xs text-amber-800">Add a username and headline before publishing.</p>}
        </div>
        <form action={publishAction} className="flex items-center gap-2">
          <input type="hidden" name="published" value={String(!isPublished)} />
          <button type="submit" disabled={publishPending || (!isPublished && (!hasUsername || !hasHeadline))} className={`rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-40 ${isPublished ? 'border border-ink/20 bg-card text-ink' : 'bg-ink text-paper'}`}>
            {publishPending && <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />}
            {isPublished ? 'Unpublish profile' : 'Publish profile'}
          </button>
        </form>
      </div>
      <Feedback state={publishState} />

      <div>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><p className="font-mono text-[10px] uppercase tracking-wider text-muted">Your proof of work</p><h3 className="mt-1 font-display text-2xl">Portfolio items</h3></div>
          <span className="font-mono text-[10px] text-muted">{items.length} / 30</span>
        </div>
        {items.length > 0 ? <div className="mb-5 grid gap-3 sm:grid-cols-2">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-paper">
          <div className="aspect-[16/9] bg-ink/5">{item.mediaUrl ? <img src={item.mediaUrl} alt={item.title} className="h-full w-full object-cover" /> : null}</div>
          <div className="flex items-start justify-between gap-3 p-4"><div className="min-w-0"><h4 className="font-display text-lg">{item.title}</h4><p className="mt-1 text-xs text-muted">{MEDIA_TYPE_LABELS[item.mediaType]} · {LICENSE_TYPE_LABELS[item.licenseType]}</p></div><form action={deletePortfolioItem}><input type="hidden" name="id" value={item.id} /><button type="submit" aria-label={`Delete ${item.title}`} className="rounded-full border border-ink/15 p-2 text-muted hover:border-rose-400 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></form></div>
        </article>)}</div> : <p className="mb-5 rounded-2xl border border-dashed border-ink/20 p-6 text-center text-sm text-muted">No portfolio work yet. Add your first piece below.</p>}
      </div>

      <form ref={formRef} action={addAction} className="space-y-4 rounded-2xl border border-dashed border-ink/25 p-5">
        <div className="flex items-center gap-2"><Plus className="h-4 w-4" /><h3 className="font-display text-xl">Add a portfolio item</h3></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-muted">Title<input name="title" required maxLength={120} className={`${field} mt-1`} placeholder="e.g. Product launch film" /></label>
          <label className="block text-xs text-muted">Media type<select name="mediaType" className={`${field} mt-1`}>{ALL_MEDIA_TYPES.map((type) => <option key={type} value={type}>{MEDIA_TYPE_LABELS[type]}</option>)}</select></label>
        </div>
        <label className="block text-xs text-muted">Description<textarea name="description" maxLength={2000} rows={2} className={`${field} mt-1`} placeholder="What was the creative goal?" /></label>
        <label className="block text-xs text-muted">Media URL (HTTPS)<input name="mediaUrl" type="url" required className={`${field} mt-1`} placeholder="https://..." /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs text-muted">Aspect ratio<select name="aspectRatio" className={`${field} mt-1`}>{ALL_ASPECT_RATIOS.map((ratio) => <option key={ratio}>{ratio}</option>)}</select></label>
          <label className="block text-xs text-muted">Licence<select name="licenseType" className={`${field} mt-1`}>{Object.entries(LICENSE_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="block text-xs text-muted">Seed<input name="seed" type="number" min="0" step="1" defaultValue="0" className={`${field} mt-1`} /></label>
        </div>
        <label className="block text-xs text-muted">AI tools (comma-separated)<input name="toolsUsed" className={`${field} mt-1`} placeholder={ALL_TOOLS.slice(0, 3).join(', ')} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-muted">Model / checkpoint<input name="modelCheckpoint" maxLength={160} className={`${field} mt-1`} placeholder="Model name" /></label>
          <label className="block text-xs text-muted">Sampler<input name="sampler" maxLength={100} className={`${field} mt-1`} placeholder="e.g. DPM++ 2M" /></label>
          <label className="block text-xs text-muted">Steps<input name="steps" type="number" min="1" className={`${field} mt-1`} /></label>
          <label className="block text-xs text-muted">CFG scale<input name="cfgScale" type="number" min="0" step="0.1" className={`${field} mt-1`} /></label>
        </div>
        <label className="block text-xs text-muted">Prompt snippet<textarea name="promptSnippet" rows={2} maxLength={2000} className={`${field} mt-1`} placeholder="A short, safe-to-share excerpt" /></label>
        <label className="block text-xs text-muted">Negative prompt<textarea name="negativePromptSnippet" rows={2} maxLength={2000} className={`${field} mt-1`} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-muted">LoRAs (comma-separated)<input name="loras" className={`${field} mt-1`} /></label>
          <label className="block text-xs text-muted">ControlNets (comma-separated)<input name="controlNets" className={`${field} mt-1`} /></label>
        </div>
        <div className="flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="commercialLicensed" /> Commercial licence confirmed</label><label className="flex items-center gap-2"><input type="checkbox" name="revisionReady" /> Revision-ready workflow</label></div>
        <Feedback state={addState} />
        <button type="submit" disabled={addPending} className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper hover:bg-vermilion disabled:opacity-40">
          {addPending ? <><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Saving…</> : <><Check className="mr-2 inline h-4 w-4" />Save portfolio item</>}
        </button>
      </form>
    </div>
  )
}
