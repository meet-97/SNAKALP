'use client'

import { useState, useTransition } from 'react'
import { Flag, X } from 'lucide-react'
import { toast } from 'sonner'
import { submitCreatorReport } from '@/app/creators/actions'

export default function ReportCreatorButton({ creatorId }: { creatorId: string }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('Misleading or impersonating profile')
  const [details, setDetails] = useState('')
  const [pending, startTransition] = useTransition()

  function submit() {
    startTransition(async () => {
      const result = await submitCreatorReport(creatorId, reason, details)
      if (result.error) toast.error(result.error)
      else { toast.success('Report submitted to the moderation team.'); setOpen(false); setDetails('') }
    })
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold text-muted transition hover:border-vermilion hover:text-vermilion">
      <Flag size={13} /> Report profile
    </button>
    {open && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/55 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="report-creator-title" className="w-full max-w-lg rounded-3xl border border-ink/10 bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><p className="font-mono text-[9px] uppercase tracking-[.18em] text-vermilion">Trust & safety</p><h2 id="report-creator-title" className="mt-2 font-display text-3xl">Report this profile</h2></div><button type="button" onClick={() => setOpen(false)} aria-label="Close report dialog" className="rounded-full p-2 hover:bg-ink/5"><X size={18}/></button></div>
        <p className="mt-2 text-xs leading-5 text-muted">Reports are private and reviewed by the SNAKALP moderation team. Please provide accurate information.</p>
        <label className="mt-5 block text-xs font-semibold">Reason<select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion"><option>Misleading or impersonating profile</option><option>Stolen or unauthorised portfolio work</option><option>Fraud or suspicious activity</option><option>Abusive or inappropriate content</option><option>Other</option></select></label>
        <label className="mt-4 block text-xs font-semibold">Details (optional)<textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={2000} rows={4} placeholder="Explain what happened…" className="mt-2 w-full resize-y rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion" /></label>
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-full border border-ink/15 px-4 py-2.5 text-xs font-semibold">Cancel</button><button type="button" disabled={pending} onClick={submit} className="rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-paper disabled:opacity-50">{pending ? 'Submitting…' : 'Submit report'}</button></div>
      </section>
    </div>}
  </>
}
