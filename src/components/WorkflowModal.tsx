'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, X, Workflow, ShieldCheck, Play } from 'lucide-react'
import type { Creator, PortfolioItem } from '@/types'
import { LICENSE_TYPE_LABELS, MEDIA_TYPE_LABELS } from '@/data/options'

interface WorkflowModalProps {
  item: PortfolioItem | null
  creator: Creator | null
  onClose: () => void
}

function BlueprintRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 border-b border-[#e8e0d2] py-3 last:border-0 sm:grid-cols-[140px_1fr]">
      <dt className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink">{children}</dd>
    </div>
  )
}

export default function WorkflowModal({ item, creator, onClose }: WorkflowModalProps) {
  const [copied, setCopied] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!item) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKeyDown)
    closeButtonRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [item, onClose])

  useEffect(() => { setCopied(false) }, [item])
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (!item) return null

  const { workflow } = item
  const playable = ['video', 'audio', 'animation'].includes(item.mediaType)
  const copySeed = async () => {
    try {
      await navigator.clipboard.writeText(String(workflow.seed))
      setCopied(true)
    } catch { setCopied(false) }
  }

  return (
    <div className="fixed inset-0 z-[70] flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-ink/55 backdrop-blur-sm" aria-hidden="true" />
      <aside
        role="dialog" aria-modal="true" aria-labelledby="workflow-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l border-[#e8e0d2] bg-card text-ink shadow-2xl anim-rise"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e8e0d2] bg-card/95 px-5 py-4 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime"><Workflow className="h-4 w-4" /></span>
            <div><p className="font-display text-lg leading-none">Proof of Workflow</p><p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Transparent creative process</p></div>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close workflow" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d3cabb] transition hover:bg-ink hover:text-paper"><X className="h-4 w-4" /></button>
        </header>

        <div className="space-y-7 px-5 py-6 sm:px-8 sm:py-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#e8e0d2] bg-paper" style={{ aspectRatio: item.aspectRatio.replace(':', ' / '), maxHeight: '54vh' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.mediaUrl} alt={item.title} className="h-full w-full object-contain" />
            <span className="absolute left-3 top-3 rounded-full bg-ink px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-paper">{MEDIA_TYPE_LABELS[item.mediaType]}</span>
            {playable && <span className="pointer-events-none absolute inset-0 flex items-center justify-center"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-lime text-ink shadow-xl"><Play className="ml-0.5 h-5 w-5 fill-current" /></span></span>}
          </div>

          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion">The finished output</p>
            <h2 id="workflow-modal-title" className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{item.title}</h2>
            {creator && <p className="mt-2 text-sm text-muted">Created by <span className="font-semibold text-ink">{creator.handle}</span></p>}
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">{item.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">{item.toolsUsed.map((tool) => <span key={tool} className="rounded-full border border-[#d3cabb] px-3 py-1 font-mono text-[10px]">{tool}</span>)}</div>
          </section>

          <section className="rounded-2xl border border-[#e8e0d2] bg-paper p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e8e0d2] pb-4">
              <div><p className="font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion">Behind the pixels</p><h3 className="mt-1 font-display text-2xl">Workflow blueprint</h3></div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-semibold ${workflow.revisionReady ? 'bg-lime text-ink' : 'bg-[#e8e0d2] text-muted'}`}>
                {workflow.revisionReady ? <Check className="h-3 w-3" /> : null}{workflow.revisionReady ? 'Revision-ready' : 'Not revision-ready'}
              </span>
            </div>
            <dl className="mt-2">
              <BlueprintRow label="Model checkpoint">{workflow.modelCheckpoint}</BlueprintRow>
              <BlueprintRow label="Seed"><span className="flex flex-wrap items-center gap-3"><code className="font-mono">{workflow.seed}</code><button type="button" onClick={copySeed} className="inline-flex items-center gap-1 rounded-full border border-[#d3cabb] px-2.5 py-1 text-[10px] font-semibold hover:border-vermilion">{copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{copied ? 'Copied' : 'Copy seed'}</button></span></BlueprintRow>
              {workflow.sampler && <BlueprintRow label="Sampler">{workflow.sampler}</BlueprintRow>}
              {workflow.steps !== undefined && <BlueprintRow label="Steps">{workflow.steps}</BlueprintRow>}
              {workflow.cfgScale !== undefined && <BlueprintRow label="CFG scale">{workflow.cfgScale}</BlueprintRow>}
              {!!workflow.loras?.length && <BlueprintRow label="LoRAs"><div className="flex flex-wrap gap-2">{workflow.loras.map((value) => <code key={value} className="rounded bg-[#e8e0d2] px-2 py-1 text-xs">{value}</code>)}</div></BlueprintRow>}
              {!!workflow.controlNets?.length && <BlueprintRow label="ControlNets"><div className="flex flex-wrap gap-2">{workflow.controlNets.map((value) => <code key={value} className="rounded bg-[#e8e0d2] px-2 py-1 text-xs">{value}</code>)}</div></BlueprintRow>}
              <BlueprintRow label="Prompt"><p className="rounded-xl bg-card p-3 font-mono text-xs leading-6">{workflow.promptSnippet}</p></BlueprintRow>
              {workflow.negativePromptSnippet && <BlueprintRow label="Negative prompt"><p className="rounded-xl bg-card p-3 font-mono text-xs leading-6">{workflow.negativePromptSnippet}</p></BlueprintRow>}
            </dl>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#e8e0d2] p-4"><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-vermilion" /><p className="font-mono text-[10px] uppercase tracking-wider">Usage & licensing</p></div><p className="mt-3 font-display text-xl">{LICENSE_TYPE_LABELS[item.licenseType]}</p><p className="mt-1 text-xs leading-5 text-muted">{item.commercialLicensed ? 'Marked as commercially licensed by the creator.' : 'Commercial use is not confirmed for this work.'}</p></div>
            <div className="rounded-2xl border border-[#e8e0d2] p-4"><p className="font-mono text-[10px] uppercase tracking-wider">Reproducibility</p><p className="mt-3 font-display text-xl">{workflow.revisionReady ? 'Ready to iterate' : 'Creator review needed'}</p><p className="mt-1 text-xs leading-5 text-muted">Workflow settings are shared to help brands understand how the output was produced.</p></div>
          </section>
        </div>
      </aside>
    </div>
  )
}
