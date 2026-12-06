'use client'

import { useEffect, useState, useTransition } from 'react'
import type { ReactNode } from 'react'
import type { CommercialUse } from '@/types'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, BadgeCheck, Check, Clock3, MessageCircle, ShieldCheck, Sparkles, X } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { listMyInvitations, respondToInvitation } from '@/app/phase8/actions'
import type { Invitation } from '@/app/phase8/actions'

function DetailChip({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return <span className={`rounded-full px-3 py-1.5 text-[10px] font-medium ${accent ? 'bg-lime/70 text-ink' : 'border border-ink/10 bg-paper text-muted'}`}>{children}</span>
}

function commercialSummary(value: CommercialUse | null | undefined) {
  if (!value) return 'Commercial usage not specified'
  const channels = value.channels?.length ? value.channels.join(', ') : 'Channels to be discussed'
  const duration = Number(value.durationMonths) > 0 ? `${value.durationMonths} months` : 'Duration to be discussed'
  return `${value.required ? 'Commercial rights required' : 'Commercial rights not required'} · ${channels} · ${duration} · ${value.territory || 'Territory to be discussed'}${value.exclusive ? ' · Exclusive' : ''}`
}

export default function InvitationsClient() {
  const [items, setItems] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [busy, startTransition] = useTransition()

  async function refresh() {
    const result = await listMyInvitations()
    if (result.error) toast.error(result.error)
    else setItems(result.data)
    setLoading(false)
  }

  useEffect(() => { void refresh() }, [])

  function respond(id: string, decision: 'accepted' | 'declined') {
    setBusyId(id)
    startTransition(async () => {
      const result = await respondToInvitation(id, decision)
      setBusyId(null)
      if (result.error) { toast.error(result.error); return }
      toast.success(decision === 'accepted' ? 'You’re in. Your private project room is ready.' : 'Invitation declined.')
      await refresh()
    })
  }

  const pending = items.filter((item) => item.status === 'pending')

  return (
    <main className="min-h-screen overflow-hidden bg-paper px-4 py-8 text-ink sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <motion.header initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="relative mb-9 overflow-hidden rounded-[2rem] bg-ink p-6 text-paper sm:p-9">
          <motion.div aria-hidden className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border border-lime/20" animate={{ rotate: 360 }} transition={{ duration: 45, repeat: Infinity, ease: 'linear' }} />
          <motion.div aria-hidden className="pointer-events-none absolute -right-4 -top-16 h-56 w-56 rounded-full border border-white/10" animate={{ rotate: -360, scale: [1, 1.05, 1] }} transition={{ duration: 28, repeat: Infinity, ease: 'linear' }} />
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-lime/25 bg-lime/10 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[.18em] text-lime"><Sparkles className="h-3 w-3" /> Your next collaboration</div>
              <h1 className="mt-4 font-display text-5xl leading-[.95] tracking-tight sm:text-7xl">Invitations<span className="text-lime">.</span></h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-paper/65">A brand has a project in mind and sees a fit in your work. Review the complete brief, decide on your terms, and open a private project room when you accept.</p>
            </div>
            <div className="relative rounded-2xl border border-white/15 bg-white/5 px-5 py-4 backdrop-blur-sm">
              <p className="font-mono text-[9px] uppercase tracking-widest text-paper/50">Awaiting your response</p>
              <p className="mt-1 font-display text-4xl text-lime">{String(pending.length).padStart(2, '0')}</p>
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-paper/60"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" /> Live in your workspace</div>
            </div>
          </div>
          <div className="relative z-10 mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-5 text-[10px] text-paper/55"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-lime" /> Your identity stays masked</span><span className="inline-flex items-center gap-1.5"><MessageCircle className="h-3.5 w-3.5 text-lime" /> Accept to unlock private chat</span></div>
        </motion.header>

        {loading ? <div className="rounded-3xl border border-[#e8e0d2] bg-card p-12 text-center"><motion.div className="mx-auto h-8 w-8 rounded-full border-2 border-ink/15 border-t-vermilion" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} /><p className="mt-4 font-mono text-[10px] uppercase tracking-widest text-muted">Finding your invitations</p></div> : items.length === 0 ? <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-dashed border-[#d3cabb] bg-card p-10 text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime/50"><Sparkles className="h-6 w-6" /></div><h2 className="mt-4 font-display text-3xl">Your next project starts here.</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">No invitations just yet. Keep your portfolio fresh — when a brand shortlists you, the full project brief will appear here.</p></motion.div> : (
          <div className="space-y-5">
            <AnimatePresence initial={false}>
              {items.map((item, index) => {
                const brief = item.brief
                const isPending = item.status === 'pending'
                return (
                  <motion.article key={item.id} layout initial={{ opacity: 0, y: 24, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0 }} transition={{ duration: .38, delay: Math.min(index, 5) * .055 }} className="group relative overflow-hidden rounded-[1.75rem] border border-[#e8e0d2] bg-card shadow-[0_18px_50px_-42px_rgba(20,17,15,.45)]">
                    {isPending && <motion.div aria-hidden className="absolute inset-x-0 top-0 h-1 origin-left bg-lime" initial={{ scaleX: .15 }} animate={{ scaleX: [0.15, 1, .15] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} />}
                    <div className="p-5 sm:p-7">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-[9px] uppercase tracking-[.18em] text-vermilion">Project invitation</span><span className="text-[9px] text-muted">· {new Date(item.created_at).toLocaleDateString()}</span></div>
                          <h2 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{brief?.title ?? 'Project brief'}</h2>
                          <p className="mt-2 flex items-center gap-2 text-xs text-muted"><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-lime"><ShieldCheck className="h-3.5 w-3.5" /></span>{item.status === 'accepted' ? `Brand revealed: ${brief?.brand_name || 'Brand'}` : 'Confidential brand · identity revealed after acceptance'}</p>
                        </div>
                        <motion.span layout className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider ${isPending ? 'bg-lime text-ink' : item.status === 'accepted' ? 'bg-ink text-lime' : 'bg-ink/5 text-muted'}`}>
                          {isPending ? <Clock3 className="h-3 w-3" /> : item.status === 'accepted' ? <BadgeCheck className="h-3 w-3" /> : <X className="h-3 w-3" />}{item.status}
                        </motion.span>
                      </div>

                      {brief && <>
                        <div className="mt-6 rounded-2xl bg-paper p-4 sm:p-5">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-[9px] uppercase tracking-[.16em] text-vermilion">Complete project brief</p><span className="font-mono text-[9px] uppercase text-muted">All project requirements</span></div>
                          <p className="whitespace-pre-wrap text-sm leading-7 text-ink/80">{brief.description}</p>
                          <div className="mt-4 flex flex-wrap gap-2"><DetailChip accent>{brief.deliverable_type}</DetailChip><DetailChip>{brief.aspect_ratio}</DetailChip><DetailChip>₹{Number(brief.budget_min).toLocaleString('en-IN')}–₹{Number(brief.budget_max).toLocaleString('en-IN')}</DetailChip><DetailChip>{brief.deadline_days} day deadline</DetailChip></div>
                        </div>
                        <div className="mt-5 grid gap-5 sm:grid-cols-2">
                          <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[.16em] text-muted">Creative direction</p><div className="flex flex-wrap gap-1.5">{brief.style_tags.length ? brief.style_tags.map((tag) => <DetailChip key={tag}>{tag}</DetailChip>) : <span className="text-xs text-muted">No style tags specified</span>}</div></div>
                          <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[.16em] text-muted">Required AI tools</p><div className="flex flex-wrap gap-1.5">{brief.required_tools.length ? brief.required_tools.map((tag) => <DetailChip key={tag} accent>{tag}</DetailChip>) : <span className="text-xs text-muted">Flexible tool choice</span>}</div></div>
                          <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[.16em] text-muted">Required skills</p><div className="flex flex-wrap gap-1.5">{brief.required_skills.length ? brief.required_skills.map((tag) => <DetailChip key={tag}>{tag}</DetailChip>) : <span className="text-xs text-muted">No specific skills listed</span>}</div></div>
                          <div><p className="mb-2 font-mono text-[9px] uppercase tracking-[.16em] text-muted">Commercial usage & rights</p><p className="rounded-xl border border-ink/10 p-3 text-xs leading-5 text-muted">{commercialSummary(brief.commercial_use)}</p></div>
                        </div>
                      </>}

                      {isPending && <div className="mt-6 flex flex-col justify-between gap-4 border-t border-ink/10 pt-5 sm:flex-row sm:items-center"><p className="max-w-sm text-[11px] leading-5 text-muted">Accepting opens a private project conversation. Your real name and contact details remain hidden.</p><div className="flex flex-wrap gap-2"><motion.button type="button" whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: .97 }} disabled={busy} onClick={() => respond(item.id, 'declined')} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-3 text-xs font-semibold transition hover:border-vermilion hover:text-vermilion disabled:opacity-50"><X className="h-3.5 w-3.5" /> Pass</motion.button><motion.button type="button" whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: .97 }} disabled={busy} onClick={() => respond(item.id, 'accepted')} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-semibold text-paper shadow-lg shadow-ink/10 transition hover:bg-vermilion disabled:opacity-50">{busyId === item.id ? 'Opening your project…' : 'Accept invitation'} <ArrowUpRight className="h-4 w-4 text-lime" /></motion.button></div></div>}
                      {item.status === 'accepted' && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5"><p className="inline-flex items-center gap-2 text-xs text-muted"><BadgeCheck className="h-4 w-4 text-vermilion" /> You’re connected. Your project room is ready.</p><Link href="/messages" className="inline-flex items-center gap-2 rounded-full bg-lime px-5 py-3 text-xs font-semibold text-ink transition hover:bg-ink hover:text-lime"><MessageCircle className="h-4 w-4" /> Open messages <ArrowUpRight className="h-3.5 w-3.5" /></Link></div>}
                      {item.status === 'declined' && <p className="mt-5 border-t border-ink/10 pt-4 text-xs text-muted">You passed on this invitation. It remains in your history.</p>}
                    </div>
                  </motion.article>
                )
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </main>
  )
}
