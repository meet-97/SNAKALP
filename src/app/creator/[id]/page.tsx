'use client'

import { Suspense, useCallback, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, BadgeCheck, BriefcaseBusiness, Clock3, IndianRupee, Layers3, Star } from 'lucide-react'
import type { PortfolioItem } from '@/types'
import { useCreators } from '@/context/CreatorContext'
import { useAppState } from '@/context/AppContext'
import { ALL_MEDIA_TYPES, MEDIA_TYPE_LABELS } from '@/data/options'
import { formatMoney } from '@/lib/format'
import VerificationBadges from '@/components/VerificationBadges'
import WorkflowModal from '@/components/WorkflowModal'
import ReportCreatorButton from '@/components/ReportCreatorButton'
import { useWorkspace } from '@/context/WorkspaceContext'

function CreatorProfileContent() {
  const params = useParams<{ id: string }>()
  const { briefs, shortlistCreator } = useAppState()
  const { canManageCreators, role } = useWorkspace()
  const { creators, loading: creatorsLoading, error } = useCreators()
  const [selectedItem, setSelectedItem] = useState<PortfolioItem | null>(null)
  const [selectedBriefId, setSelectedBriefId] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [failedAvatar, setFailedAvatar] = useState(false)
  const closeModal = useCallback(() => setSelectedItem(null), [])
  const creator = creators.find((entry) => entry.id === params.id)

  if (creatorsLoading) return <main className="min-h-[60vh] bg-paper p-10 text-center font-mono text-xs uppercase tracking-wider text-muted">Loading creator profile…</main>
  if (error) return <main className="mx-auto max-w-4xl px-5 py-24 text-center"><p role="alert" className="text-sm text-rose-700">Could not load creator profile: {error}</p><Link href="/discover" className="mt-6 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper">Back to Discover</Link></main>

  if (!creator) return <main className="mx-auto max-w-4xl px-5 py-24 text-center"><p className="font-mono text-xs uppercase tracking-widest text-vermilion">404 · Creator not found</p><h1 className="mt-3 font-display text-4xl">This profile has moved.</h1><Link href="/discover" className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper">Back to Discover <ArrowUpRight className="h-4 w-4" /></Link></main>

  const openBriefs = briefs.filter((brief) => brief.status === 'open')
  const stats = [
    { label: 'Rating', value: `${creator.rating.toFixed(1)} / 5`, icon: Star },
    { label: 'Projects', value: String(creator.completedProjects), icon: BriefcaseBusiness },
    { label: 'Turnaround', value: `${creator.turnaroundDays} days`, icon: Clock3 },
    { label: 'Starting rate', value: `${formatMoney(creator.hourlyRate)} / hr`, icon: IndianRupee },
  ]
  const handleShortlist = async () => {
    const brief = openBriefs.find((entry) => entry.id === selectedBriefId)
    if (!brief) return
    const succeeded = await shortlistCreator(brief.id, creator.id)
    if (succeeded) {
      setConfirmation(`Invitation sent for “${brief.title}”.`)
      setSelectedBriefId('')
    }
  }

  return (
    <main className="min-h-screen bg-paper px-4 pb-20 pt-6 text-ink sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-7">
        <Link href="/discover" className="inline-flex w-fit items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted transition hover:text-vermilion"><ArrowLeft className="h-3.5 w-3.5" /> Back to Discover</Link>

        <section className="relative overflow-hidden rounded-[2rem] border border-[#e8e0d2] bg-card p-6 sm:p-9">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-vermilion/15" /><div className="pointer-events-none absolute -right-2 -top-10 h-44 w-44 rounded-full border border-vermilion/15" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[1.6rem] bg-lime font-display text-3xl text-ink sm:h-28 sm:w-28">
              {creator.avatarUrl && !failedAvatar ? <><img src={creator.avatarUrl} alt={`${creator.handle} avatar`} onError={() => setFailedAvatar(true)} className="h-full w-full object-cover" /></> : creator.handle.replace('@', '').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-lime px-3 py-1 font-mono text-[9px] font-bold uppercase tracking-wider">{creator.experienceLevel} creator</span><span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-muted"><BadgeCheck className="h-3.5 w-3.5 text-vermilion" /> Workflow-first profile</span></div>
              <h1 className="mt-4 break-words font-display text-4xl leading-[0.98] tracking-tight sm:text-6xl">{creator.handle}</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{creator.headline}</p>
              <div className="mt-4"><VerificationBadges verification={creator.verification} officiallyVerified={creator.officiallyVerified} size="md" /></div>
              <p className="mt-5 max-w-3xl text-sm leading-7 text-muted">{creator.bio}</p>
            </div>
          </div>
        </section>

        {(role === 'brand' || role === 'creator') && <div className="flex justify-end"><ReportCreatorButton creatorId={creator.id} /></div>}

        <section aria-label="Creator statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }, index) => <article key={label} className="rounded-2xl border border-[#e8e0d2] bg-card p-4 sm:p-5"><div className="flex items-center justify-between"><span className="font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{label}</span><Icon className={`h-4 w-4 ${index === 0 ? 'text-vermilion' : 'text-muted'}`} /></div><p className="mt-4 font-display text-2xl sm:text-3xl">{value}</p></article>)}
        </section>

        <section className="grid gap-4 rounded-[1.75rem] border border-[#e8e0d2] bg-card p-5 sm:grid-cols-3 sm:p-7">
          {[{ title: 'AI toolkit', items: creator.toolsUsed }, { title: 'Core skills', items: creator.skills }, { title: 'Specializations', items: creator.specializations }].map((group) => <div key={group.title}><h2 className="mb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{group.title}</h2><div className="flex flex-wrap gap-2">{group.items.map((item) => <span key={item} className="rounded-full border border-[#e8e0d2] bg-paper px-3 py-1.5 text-xs">{item}</span>)}</div></div>)}
        </section>
        {creator.links && creator.links.length > 0 && <section className="rounded-[1.75rem] border border-[#e8e0d2] bg-card p-5 sm:p-7"><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Elsewhere on the web</p><div className="mt-4 flex flex-wrap gap-3">{creator.links.map((link) => <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-ink/15 px-4 py-2 text-sm transition hover:border-ink hover:bg-paper">{link.label}</a>)}</div></section>}

        {canManageCreators && <section className="grid gap-5 rounded-[1.75rem] border border-ink bg-ink p-5 text-paper sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
          <div><p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lime">Build your shortlist</p><h2 className="mt-2 font-display text-3xl">A good fit starts with a brief.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-paper/65">Choose one of your open briefs to add this creator to its shortlist.</p></div>
          <div className="flex min-w-0 flex-col gap-2 sm:w-80">
            {openBriefs.length === 0 ? <Link href="/briefs/new" className="inline-flex items-center justify-center gap-2 rounded-full bg-lime px-5 py-3 text-sm font-semibold text-ink">Create a brief <ArrowUpRight className="h-4 w-4" /></Link> : <><select aria-label="Choose an open brief" value={selectedBriefId} onChange={(event) => { setSelectedBriefId(event.target.value); setConfirmation('') }} className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-3 text-sm text-paper outline-none"><option value="" className="text-ink">Choose an open brief…</option>{openBriefs.map((brief) => <option key={brief.id} value={brief.id} className="text-ink">{brief.brandName} — {brief.title}</option>)}</select><button type="button" onClick={() => void handleShortlist()} disabled={!selectedBriefId} className="rounded-full bg-lime px-5 py-3 text-sm font-semibold text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">Shortlist creator</button></>}
            {confirmation && <p role="status" className="text-xs text-lime">{confirmation}</p>}
          </div>
        </section>}

        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion">Selected work</p><h2 className="mt-1 font-display text-4xl">Portfolio<span className="text-vermilion">.</span></h2></div><p className="font-mono text-[10px] uppercase tracking-wider text-muted">{creator.featuredWork.length} pieces · tap to inspect workflow</p></div>
          {creator.featuredWork.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d3cabb] bg-card p-10 text-center"><Layers3 className="mx-auto h-7 w-7 text-muted" /><p className="mt-3 font-display text-2xl">Work is on the way.</p><p className="mt-1 text-sm text-muted">This creator has not added any portfolio items yet.</p></div> : ALL_MEDIA_TYPES.map((mediaType) => {
            const items = creator.featuredWork.filter((work) => work.mediaType === mediaType)
            if (!items.length) return null
            return <div key={mediaType} className="space-y-3"><div className="flex items-center gap-3"><h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{MEDIA_TYPE_LABELS[mediaType]}</h3><span className="h-px flex-1 bg-[#e8e0d2]" /></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((work, index) => <button key={work.id} type="button" onClick={() => setSelectedItem(work)} className="group overflow-hidden rounded-2xl border border-[#e8e0d2] bg-card text-left transition duration-300 hover:-translate-y-1 hover:border-vermilion hover:shadow-xl">
              <div className="relative aspect-[4/3] overflow-hidden bg-[#e8e0d2]"><img src={work.mediaUrl} alt={work.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /><span className="absolute left-3 top-3 rounded-full bg-card/90 px-3 py-1 font-mono text-[9px] uppercase tracking-wider">0{index + 1} / {String(items.length).padStart(2, '0')}</span><span className="absolute bottom-3 right-3 rounded-full bg-lime px-3 py-1 font-mono text-[9px] font-bold text-ink">Inspect proof ↗</span></div>
              <div className="p-4"><h4 className="font-display text-xl leading-tight">{work.title}</h4><p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{work.description}</p><div className="mt-4 flex flex-wrap gap-1.5">{work.toolsUsed.slice(0, 3).map((tool) => <span key={tool} className="rounded-full bg-paper px-2 py-1 font-mono text-[9px] text-muted">{tool}</span>)}</div></div>
            </button>)}</div></div>
          })}
        </section>
      </div>
      <WorkflowModal item={selectedItem} creator={creator} onClose={closeModal} />
    </main>
  )
}

export default function CreatorProfilePage() {
  return <Suspense fallback={<div className="min-h-[60vh] bg-paper p-10 font-mono text-xs uppercase tracking-widest text-muted">Loading creator profile…</div>}><CreatorProfileContent /></Suspense>
}
