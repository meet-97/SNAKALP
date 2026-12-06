import { Suspense } from 'react'
import { ShieldAlert, Clock3 } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth'
import { signOut } from '@/app/auth/actions'

export const metadata = { title: 'Account access restricted - SNAKALP' }

async function AccountRestrictedContent() {
  const user = await getCurrentUser()
  const pendingDeletion = user?.accountStatus === 'pending_deletion'
  const until = user?.suspendedUntil ? new Date(user.suspendedUntil) : null

  return <main className="mx-auto flex min-h-[80vh] max-w-2xl items-center px-5 py-16">
    <section className="w-full rounded-[2rem] border border-ink/10 bg-card p-7 text-center shadow-sm sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-800"><ShieldAlert size={30}/></div>
      <p className="mt-6 font-mono text-[10px] uppercase tracking-[.2em] text-vermilion">Account access notice</p>
      <h1 className="mt-2 font-display text-4xl">{pendingDeletion ? 'Deletion is scheduled.' : 'Access is temporarily restricted.'}</h1>
      <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted">{pendingDeletion
        ? 'An administrator has scheduled this account for deletion. Access is restricted during the 24-hour safety period. Contact SNAKALP support if you believe this was a mistake.'
        : 'Your account has been restricted by the SNAKALP moderation team. If you believe this is an error, contact support and include your account email.'}</p>
      {user?.suspensionReason && <div className="mt-6 rounded-2xl bg-paper p-4 text-left"><p className="font-mono text-[9px] uppercase tracking-wider text-muted">Reason provided</p><p className="mt-2 text-sm">{user.suspensionReason}</p></div>}
      {pendingDeletion && user?.deletionScheduledFor && <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted"><Clock3 size={14}/> Scheduled for {new Date(user.deletionScheduledFor).toLocaleString('en-IN')}</div>}
      {!pendingDeletion && until && until.getTime() > Date.now() && <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted"><Clock3 size={14}/> Restriction ends {until.toLocaleString('en-IN')}</div>}
      <form action={signOut}><button type="submit" className="mt-8 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-paper">Sign out</button></form>
    </section>
  </main>
}

export default function AccountRestrictedPage() {
  return <Suspense fallback={<div className="min-h-[80vh] animate-pulse bg-paper" />}><AccountRestrictedContent /></Suspense>
}
