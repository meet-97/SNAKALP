'use client'

import { AlertTriangle, Check, Loader2, Lock, Plus } from 'lucide-react'
import { useActionState, useEffect, useState, useTransition } from 'react'
import { addLink, requestCreatorVerification, saveProfileBasics, saveUsername, type StudioState } from '@/app/studio/actions'
import LinkCard from '@/components/studio/LinkCard'
import PortfolioManager from '@/components/studio/PortfolioManager'
import CreatorMarketplaceSettings from '@/components/studio/CreatorMarketplaceSettings'
import { LINK_KINDS, MAX_LINKS } from '@/lib/links'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import type { StudioData } from '@/lib/studio'

const USERNAME_RE = /^[a-z][a-z0-9._]{2,19}$/

const input =
  'w-full rounded-2xl border border-ink/20 bg-card px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-ink focus:ring-4 focus:ring-lime/60'

function Feedback({ state }: { state: StudioState }) {
  if (state?.error) return <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{state.error}</p>
  if (state?.message) return <p role="status" className="rounded-2xl bg-lime/60 px-4 py-2.5 text-sm">{state.message}</p>
  return null
}

function Card({ index, title, note, children }: { index: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-ink/10 bg-card p-6 sm:p-8">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">{index}</p>
      <h2 className="mt-2 font-display text-3xl leading-none tracking-tight">{title}</h2>
      {note && <p className="mt-3 max-w-xl text-sm text-muted">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}

export default function StudioEditor({ data }: { data: StudioData }) {
  const [username, setUsername] = useState(data.username ?? '')
  const [headline, setHeadline] = useState(data.headline)
  const [bio, setBio] = useState(data.bio)
  const [check, setCheck] = useState<'idle' | 'checking' | 'free' | 'taken' | 'invalid'>('idle')
  const [usernameState, usernameAction, usernamePending] = useActionState(saveUsername, null)
  const [basicsState, basicsAction, basicsPending] = useActionState(saveProfileBasics, null)
  const [linkState, linkAction, linkPending] = useActionState(addLink, null)
  const [verificationNote, setVerificationNote] = useState('')
  const [verificationPending, startVerification] = useTransition()

  useEffect(() => {
    const value = username.trim().toLowerCase()
    if (!value || value === (data.username ?? '')) {
      setCheck('idle')
      return
    }
    if (!USERNAME_RE.test(value)) {
      setCheck('invalid')
      return
    }
    setCheck('checking')
    const timer = setTimeout(async () => {
      const { data: free, error } = await createClient().rpc('username_available', { candidate: value })
      setCheck(error ? 'idle' : free ? 'free' : 'taken')
    }, 450)
    return () => clearTimeout(timer)
  }, [username, data.username])

  const shownName = (data.username ?? username.trim().toLowerCase()) || 'yourname'
  const canAddMore = data.links.length < MAX_LINKS

  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-wider text-vermilion">&#9679; Creator studio</p>
      <h1 className="mt-3 font-display text-[clamp(3rem,7vw,5.5rem)] leading-[0.95] tracking-[-0.035em]">
        Your <em className="text-vermilion">public</em> face.
      </h1>
      <p className="mt-4 max-w-xl text-muted">
        Brands only ever see your username. Your real name and contact details stay private, and all conversations happen inside SNAKALP.
      </p>

      {!data.ready && (
        <div className="mt-8 flex gap-3 rounded-3xl border border-amber-400/50 bg-amber-50 p-5 text-sm" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden />
          <p>
            The database is not ready for the studio yet. Open the <strong>SQL Editor</strong> in Supabase and run the{' '}
            <strong>Step 7a</strong> script, then refresh this page.
          </p>
        </div>
      )}

      <section className="mt-8 rounded-3xl border border-ink/10 bg-card p-6 sm:p-8">
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Trust / Verification</p>
        <h2 className="mt-2 font-display text-2xl">Request creator verification</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">Tell the SNAKALP team what evidence you have available, such as original workflow records, portfolio ownership or relevant client work. An admin will review your request.</p>
        <textarea value={verificationNote} onChange={(event) => setVerificationNote(event.target.value)} maxLength={1000} placeholder="Add a short note about your verification evidence..." className="mt-4 min-h-24 w-full rounded-2xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion" />
        <button type="button" disabled={verificationPending} onClick={() => startVerification(async () => {
          const result = await requestCreatorVerification(verificationNote)
          if (result.error) toast.error(result.error)
          else { toast.success('Verification request submitted.'); setVerificationNote('') }
        })} className="mt-3 rounded-full bg-ink px-5 py-3 text-xs font-semibold text-paper disabled:opacity-50">{verificationPending ? 'Submitting…' : 'Submit for review'}</button>
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          <Card
            index="01 / Username"
            title="Pick your public name"
            note="Unique, 3 to 20 characters. It cannot be your real name or email name. You can change it once every 30 days."
          >
            <form action={usernameAction} className="space-y-4">
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted">@</span>
                <input
                  name="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={20}
                  placeholder="pixel.nomad"
                  aria-label="Username"
                  className={`${input} pl-9 pr-32`}
                />
                <span className="absolute inset-y-0 right-4 flex items-center font-mono text-[11px] uppercase tracking-wider">
                  {check === 'checking' && <span className="flex items-center gap-1 text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking</span>}
                  {check === 'free' && <span className="flex items-center gap-1 text-emerald-700"><Check className="h-3.5 w-3.5" aria-hidden /> Available</span>}
                  {check === 'taken' && <span className="text-rose-700">Taken</span>}
                  {check === 'invalid' && <span className="text-amber-800">Check format</span>}
                </span>
              </div>
              <ul className="grid gap-1 text-xs text-muted sm:grid-cols-2">
                <li>Letters, numbers, dots, underscores</li>
                <li>Starts with a letter</li>
                <li>No real name, email name or phone</li>
                <li>No other platform names</li>
              </ul>
              <Feedback state={usernameState} />
              <button
                type="submit"
                disabled={usernamePending || check === 'taken' || check === 'invalid' || !username.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-vermilion disabled:opacity-40"
              >
                {usernamePending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save username
              </button>
            </form>
          </Card>

          <Card index="02 / Profile" title="Say what you make" note="No emails, phone numbers or web links here. Brands contact you through SNAKALP.">
            <form action={basicsAction} className="space-y-5">
              <label className="block">
                <span className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-muted">Headline ({headline.length}/90)</span>
                <input name="headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={90} placeholder="Cinematic product films, made with ComfyUI" className={input} />
              </label>
              <label className="block">
                <span className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-muted">Bio ({bio.length}/600)</span>
                <textarea name="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={600} placeholder="Tell brands how you work, what tools you trust and what you love making." className={`${input} min-h-32`} />
              </label>
              <Feedback state={basicsState} />
              <button type="submit" disabled={basicsPending} className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-paper transition hover:bg-vermilion disabled:opacity-40">
                {basicsPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save profile
              </button>
            </form>
          </Card>

          <Card
            index="03 / Links"
            title="Work on other platforms"
            note={`Show your reels, models and code. Only work platforms are allowed, up to ${MAX_LINKS} links. Each opens in a new tab.`}
          >
            {data.links.length > 0 && (
              <div className="mb-8 grid gap-4 sm:grid-cols-2">
                {data.links.map((link) => <LinkCard key={link.id} link={link} editable />)}
              </div>
            )}
            {canAddMore ? (
              <form action={linkAction} className="space-y-4 rounded-2xl border border-dashed border-ink/25 p-5">
                <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                  <label className="block">
                    <span className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-muted">Platform</span>
                    <select name="kind" defaultValue="youtube" className={input}>
                      {LINK_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-muted">Title</span>
                    <input name="label" maxLength={40} placeholder="Showreel 2026" className={input} />
                  </label>
                </div>
                <label className="block">
                  <span className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-muted">Link (https://...)</span>
                  <input name="url" type="url" placeholder="https://www.youtube.com/watch?v=..." className={input} />
                </label>
                <Feedback state={linkState} />
                <button type="submit" disabled={linkPending} className="inline-flex items-center gap-2 rounded-full border border-ink px-5 py-2.5 text-sm font-semibold transition hover:bg-ink hover:text-paper disabled:opacity-40">
                  {linkPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />} Add link
                </button>
              </form>
            ) : (
              <p className="text-sm text-muted">You have reached the limit of {MAX_LINKS} links. Remove one to add another.</p>
            )}
          </Card>

          <Card index="04 / Marketplace profile" title="Tell brands what you do" note="These details power creator filters and AI-stack matching. They are separate from your private account identity.">
            <CreatorMarketplaceSettings experienceLevel={data.experienceLevel} toolsUsed={data.toolsUsed} skills={data.skills} specializations={data.specializations} contentTypes={data.contentTypes} hourlyRate={data.hourlyRate} turnaroundDays={data.turnaroundDays} />
          </Card>

          <Card index="05 / Portfolio" title="Show the work behind the result" note="Add public work with the workflow and licence details brands need to evaluate it. Media is linked by HTTPS URL for now; direct uploads will be added with storage integration.">
            <PortfolioManager items={data.portfolio} isPublished={data.isPublished} hasUsername={Boolean(data.username)} hasHeadline={Boolean(data.headline.trim())} />
          </Card>
        </div>

        {/* Live preview of what brands see */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 font-mono text-[11px] uppercase tracking-wider text-muted">How brands see you</p>
          <div className="overflow-hidden rounded-3xl bg-ink text-paper shadow-[0_40px_60px_-34px_rgba(20,17,15,0.7)]">
            <div className="h-28 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.14)_0_1px,transparent_1px_16px),linear-gradient(160deg,#ffd0bd,#e8431a_70%,#7a1f0a)]" />
            <div className="p-6">
              <h3 className="font-display text-4xl leading-none tracking-tight">@{shownName}</h3>
              <p className="mt-3 text-sm text-paper/80">{headline || 'Your headline appears here.'}</p>
              {bio && <p className="mt-3 text-xs leading-relaxed text-paper/60">{bio}</p>}

              <div className="mt-6 space-y-3">
                {data.links.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-paper/25 p-4 text-xs text-paper/60">Your links appear here as cards.</p>
                ) : (
                  data.links.map((link) => <LinkCard key={link.id} link={link} />)
                )}
              </div>

              <p className="mt-6 flex items-center gap-2 border-t border-paper/15 pt-4 font-mono text-[10px] uppercase tracking-wider text-lime">
                <Lock className="h-3.5 w-3.5" aria-hidden /> Real name and contact hidden
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
