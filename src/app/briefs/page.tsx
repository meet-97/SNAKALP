'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowUpRight, BadgeIndianRupee, CalendarClock, ChevronLeft, ChevronRight, FileText, Plus, Sparkles, Users } from 'lucide-react'
import { useAppState } from '@/context/AppContext'
import { rankCreatorsForBrief } from '@/lib/filters'
import { useCreators } from '@/context/CreatorContext'
import { formatMoney } from '@/lib/format'
import { BRIEF_STATUS_LABELS, BRIEF_STATUS_ORDER, MEDIA_TYPE_LABELS } from '@/data/options'
import BriefTracker from '@/components/BriefTracker'
import BriefModal from '@/components/BriefModal'
import type { BriefStatus, ProjectBrief } from '@/types'

function describeCommercialUse(brief: ProjectBrief) {
  const use = brief.commercialUse
  if (!use.required) return 'Not for commercial use'
  const channels = use.channels.length ? use.channels.join(', ') : 'No channels chosen'
  return `${channels} · ${use.durationMonths} ${use.durationMonths === 1 ? 'month' : 'months'} · ${use.territory} · ${use.exclusive ? 'Exclusive' : 'Non-exclusive'}`
}

function Tag({ children, accent = false }: { children: React.ReactNode; accent?: boolean }) {
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] ${accent ? 'border-vermilion/30 bg-vermilion/5 text-vermilion' : 'border-[#e8e0d2] bg-paper text-muted'}`}>{children}</span>
}

function BriefCard({ brief, creators }: { brief: ProjectBrief; creators: import('@/types').Creator[] }) {
  const { setBriefStatus, shortlistCreator, assignCreator } = useAppState()
  const [expanded, setExpanded] = useState(true)
  const topMatches = rankCreatorsForBrief(creators, brief).slice(0, 3)
  const index = BRIEF_STATUS_ORDER.indexOf(brief.status)
  const previous: BriefStatus | null = index > 0 ? BRIEF_STATUS_ORDER[index - 1] : null
  const next: BriefStatus | null = index >= 0 && index < BRIEF_STATUS_ORDER.length - 1 ? BRIEF_STATUS_ORDER[index + 1] : null
  const assigned = brief.assignedCreatorId ? creators.find((creator) => creator.id === brief.assignedCreatorId) : undefined

  return (
    <article className="overflow-hidden rounded-[1.75rem] border border-[#e8e0d2] bg-card">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-lime px-3 py-1 font-mono text-[9px] font-bold uppercase tracking-wider">{brief.brandName}</span><span className="font-mono text-[9px] uppercase tracking-wider text-muted">{new Date(brief.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span></div><h2 className="mt-3 font-display text-3xl leading-tight">{brief.title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{brief.description}</p></div>
          <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="rounded-full border border-[#d3cabb] px-4 py-2 font-mono text-[9px] uppercase tracking-wider transition hover:bg-ink hover:text-paper">{expanded ? 'Collapse −' : 'Details +'}</button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[{ label: 'Deliverable', value: MEDIA_TYPE_LABELS[brief.deliverableType], icon: FileText }, { label: 'Budget range', value: `${formatMoney(brief.budgetMin)} – ${formatMoney(brief.budgetMax)}`, icon: BadgeIndianRupee }, { label: 'Deadline', value: `${brief.deadlineDays} days`, icon: CalendarClock }, { label: 'Creator matches', value: `${topMatches.length} suggested`, icon: Users }].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-xl bg-paper p-3"><div className="flex items-center gap-1.5 text-muted"><Icon className="h-3.5 w-3.5" /><span className="font-mono text-[8px] uppercase tracking-wider">{label}</span></div><p className="mt-2 text-sm font-semibold">{value}</p></div>)}
        </div>
        <div className="mt-5 rounded-xl border border-[#e8e0d2] px-4 py-3"><BriefTracker status={brief.status} /><div className="mt-2 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">Current status: <strong className="text-ink">{BRIEF_STATUS_LABELS[brief.status]}</strong>{assigned && <span> · Assigned to {assigned.handle}</span>}</p><div className="flex gap-2"><button type="button" disabled={!previous} onClick={() => previous && setBriefStatus(brief.id, previous)} className="flex items-center gap-1 rounded-full border border-[#d3cabb] px-3 py-1.5 text-[10px] disabled:opacity-30"><ChevronLeft className="h-3 w-3" /> Back</button><button type="button" disabled={!next} onClick={() => next && setBriefStatus(brief.id, next)} className="flex items-center gap-1 rounded-full border border-[#d3cabb] px-3 py-1.5 text-[10px] disabled:opacity-30">Advance <ChevronRight className="h-3 w-3" /></button></div></div></div>
      </div>

      {expanded && <div className="border-t border-[#e8e0d2] bg-paper/60 p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-5">
            <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Creative direction</p><div className="flex flex-wrap gap-2">{brief.styleTags.map((tag) => <Tag key={tag}>{tag}</Tag>)}</div></div>
            <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Required AI tools</p><div className="flex flex-wrap gap-2">{brief.requiredTools.length ? brief.requiredTools.map((tag) => <Tag key={tag} accent>{tag}</Tag>) : <span className="text-xs text-muted">No specific tools</span>}</div></div>
            <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Required skills</p><div className="flex flex-wrap gap-2">{brief.requiredSkills.length ? brief.requiredSkills.map((tag) => <Tag key={tag}>{tag}</Tag>) : <span className="text-xs text-muted">No specific skills</span>}</div></div>
            <div className="rounded-xl border border-[#e8e0d2] bg-card p-4"><p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Commercial usage</p><p className="mt-2 text-sm leading-6">{describeCommercialUse(brief)}</p></div>
          </div>
          <section><div className="mb-3 flex items-center justify-between gap-3"><div><p className="font-mono text-[9px] uppercase tracking-[0.16em] text-vermilion">AI-stack matching</p><h3 className="font-display text-2xl">Top creator fits</h3></div><span className="inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 font-mono text-[9px]"><Sparkles className="h-3 w-3" /> Live creator matches</span></div>
            {topMatches.length === 0 ? <p className="rounded-xl bg-card p-4 text-sm text-muted">No creators available to match yet.</p> : <ul className="space-y-3">{topMatches.map((match, rank) => {
              const creator = creators.find((creator) => creator.id === match.creatorId)
              if (!creator) return null
              return <li key={match.creatorId} className="rounded-2xl border border-[#e8e0d2] bg-card p-4">
                <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-paper">0{rank + 1}</span><div className="min-w-0"><p className="truncate font-display text-xl">{creator.handle}</p><p className="truncate text-[10px] text-muted">{creator.headline}</p></div></div><div className="shrink-0 text-right"><p className="font-display text-2xl">{match.score}<span className="text-sm">%</span></p><p className="font-mono text-[8px] uppercase text-muted">match score</p></div></div>
                <div className="mt-3 flex flex-wrap gap-1.5">{match.matchedTools.slice(0, 4).map((tool) => <Tag key={tool} accent>{tool}</Tag>)}{match.matchedTools.length === 0 && <span className="text-[10px] text-muted">No direct tool overlap</span>}</div>
                {match.missingTools.length > 0 && <p className="mt-2 text-[10px] text-muted">Missing: {match.missingTools.join(', ')}</p>}
                {match.licenseConflict && <p role="alert" className="mt-3 rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-800">Licence check needed: this creator has non-commercial work of this content type.</p>}
                <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={brief.shortlistedCreatorIds.includes(creator.id)} onClick={() => void shortlistCreator(brief.id, creator.id)} className="rounded-full border border-ink px-4 py-2 text-[10px] font-semibold transition hover:bg-ink hover:text-paper disabled:opacity-40">{brief.shortlistedCreatorIds.includes(creator.id) ? 'Invitation sent' : 'Send invitation'}</button><button type="button" disabled={brief.assignedCreatorId === creator.id || !brief.acceptedCreatorIds?.includes(creator.id)} onClick={() => void assignCreator(brief.id, creator.id)} title={brief.acceptedCreatorIds?.includes(creator.id) ? 'Assign this creator to the project.' : 'Assignment becomes available after the creator accepts the invitation.'} className="rounded-full bg-vermilion px-4 py-2 text-[10px] font-semibold text-white transition hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40">{brief.assignedCreatorId === creator.id ? 'Assigned' : brief.acceptedCreatorIds?.includes(creator.id) ? 'Assign creator' : 'Awaiting acceptance'}</button><Link href={`/creator/${creator.id}`} className="inline-flex items-center rounded-full px-3 py-2 text-[10px] font-semibold text-muted hover:text-vermilion">Profile <ArrowUpRight className="ml-1 h-3 w-3" /></Link></div>
              </li>
            })}</ul>}
          </section>
        </div>
      </div>}
    </article>
  )
}

export default function BriefsPage() {
  const { briefs, loading } = useAppState()
  const { creators, loading: creatorsLoading } = useCreators()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const sortedBriefs = [...briefs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const activeCount = briefs.filter((brief) => brief.status !== 'delivered').length
  const deliveredCount = briefs.filter((brief) => brief.status === 'delivered').length

  return <main className="min-h-screen bg-paper px-4 pb-20 pt-8 text-ink sm:px-6"><div className="mx-auto max-w-6xl space-y-8">
    <header className="relative overflow-hidden rounded-[2rem] bg-ink p-6 text-paper sm:p-10"><div className="pointer-events-none absolute -right-12 -top-24 h-80 w-80 rounded-full border border-white/10" /><div className="pointer-events-none absolute right-10 top-8 h-48 w-48 rounded-full border border-white/10" /><div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-lime">Brand workspace / project pipeline</p><h1 className="mt-3 font-display text-5xl leading-none sm:text-7xl">Your briefs<span className="text-lime">.</span></h1><p className="mt-4 max-w-xl text-sm leading-6 text-paper/65">Keep every creative project moving, from first brief to final delivery. See the strongest AI creator matches at a glance.</p></div><button type="button" onClick={() => setIsModalOpen(true)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-lime px-6 py-3.5 text-sm font-semibold text-ink transition hover:bg-white"><Plus className="h-4 w-4" /> Post a brief</button></div><div className="relative mt-9 grid grid-cols-2 gap-3 border-t border-white/15 pt-5 sm:max-w-md"><div><p className="font-display text-3xl">{briefs.length.toString().padStart(2, '0')}</p><p className="font-mono text-[9px] uppercase tracking-wider text-paper/50">Total briefs</p></div><div><p className="font-display text-3xl">{activeCount.toString().padStart(2, '0')} <span className="text-base text-lime">/ {deliveredCount.toString().padStart(2, '0')}</span></p><p className="font-mono text-[9px] uppercase tracking-wider text-paper/50">Active / delivered</p></div></div></header>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion">Workspace overview</p><h2 className="mt-1 font-display text-3xl">Project pipeline</h2></div><span className="font-mono text-[9px] uppercase tracking-wider text-muted">Newest briefs first · {sortedBriefs.length} records</span></div>
    {loading || creatorsLoading ? <section className="rounded-[1.75rem] border border-[#e8e0d2] bg-card px-6 py-16 text-center"><p className="font-mono text-xs uppercase tracking-wider text-muted">Loading your saved briefs…</p></section> : sortedBriefs.length === 0 ? <section className="rounded-[1.75rem] border border-dashed border-[#d3cabb] bg-card px-6 py-16 text-center"><FileText className="mx-auto h-8 w-8 text-muted" /><h2 className="mt-4 font-display text-3xl">No briefs in the pipeline.</h2><p className="mx-auto mt-2 max-w-md text-sm text-muted">Create your first brief and SNAKALP will help you identify creators with the right tools and skills.</p><button type="button" onClick={() => setIsModalOpen(true)} className="mt-6 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper">Create your first brief <ArrowUpRight className="ml-1 inline h-4 w-4" /></button></section> : <div className="space-y-5">{sortedBriefs.map((brief) => <BriefCard key={brief.id} brief={brief} creators={creators} />)}</div>}
  </div><BriefModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} /></main>
}
