'use client'

import { useMemo, useState, useTransition } from 'react'
import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { motion } from 'motion/react'
import {
  Activity, BadgeCheck, BriefcaseBusiness, Flag, ShieldCheck, Users, Building2,
  MessageSquare, Check, X, Clock3, Search, AlertTriangle, Ban, RotateCcw,
  Trash2, LockKeyhole, Eye, Send,
} from 'lucide-react'
import {
  applyAccountAction, cancelAccountDeletion, reviewReport, reviewVerification,
  scheduleAccountDeletion, sendAdminAnnouncement,
} from '@/app/admin/actions'

type Stats = {
  creators:number; brands:number; published_creators:number; briefs:number; invitations:number;
  active_conversations:number; suspended_accounts:number; pending_deletions:number
}
type Verification = { id:string; creator_profile_id:string; note:string; created_at:string; display_name:string|null; username:string|null; headline:string|null; is_published:boolean }
type Report = { id:string; reporter_profile_id:string|null; target_profile_id:string; reporter_name:string|null; target_name:string|null; reason:string; details:string; status:string; created_at:string }
type Account = {
  id:string; display_name:string|null; company_name:string|null; role:string; created_at:string;
  username:string|null; is_published:boolean|null; verification_status:string|null;
  account_status:'active'|'suspended'|'pending_deletion'; account_warning_count:number;
  suspended_until:string|null; suspension_reason:string|null; deletion_scheduled_for:string|null
}
type DeletionRequest = { id:string; target_auth_user_id:string; reason:string; scheduled_for:string; created_at:string; display_name:string|null; company_name:string|null; role:string|null; username:string|null }
type Audit = { id:string; action:string; target_type:string; target_id:string|null; details:Record<string,unknown>; created_at:string }
export type AdminDashboardData = {
  stats:Stats; verifications:Verification[]; reports:Report[]; accounts:Account[];
  deletion_requests:DeletionRequest[]; audit:Audit[]
}

const tabs = [
  {id:'overview',label:'Overview',icon:Activity},
  {id:'verification',label:'Verification',icon:BadgeCheck},
  {id:'moderation',label:'Reports',icon:Flag},
  {id:'accounts',label:'Account safety',icon:Users},
  {id:'messages',label:'Messages',icon:Send},
  {id:'deletions',label:'Deletion queue',icon:Trash2},
  {id:'audit',label:'Audit log',icon:ShieldCheck},
] as const

type TabId = (typeof tabs)[number]['id']

export default function AdminDashboard({data}:{data:AdminDashboardData}) {
  const router = useRouter()
  const [tab,setTab]=useState<TabId>('overview')
  const [busy,startTransition]=useTransition()
  const [notes,setNotes]=useState<Record<string,string>>({})
  const [durations,setDurations]=useState<Record<string,number>>({})
  const [search,setSearch]=useState('')
  const [roleFilter,setRoleFilter]=useState('all')
  const [statusFilter,setStatusFilter]=useState('all')
  const [deleteTarget,setDeleteTarget]=useState<Account|null>(null)
  const [deletePassword,setDeletePassword]=useState('')
  const [deleteConfirmation,setDeleteConfirmation]=useState('')
  const [deleteReason,setDeleteReason]=useState('')
  const [messageTitle,setMessageTitle]=useState('')
  const [messageBody,setMessageBody]=useState('')
  const [messageRole,setMessageRole]=useState<'all'|'creator'|'brand'>('all')
  const [verifiedOnly,setVerifiedOnly]=useState(false)
  const [publishedOnly,setPublishedOnly]=useState(false)

  const visibleAccounts=useMemo(()=>data.accounts.filter((account)=>{
    const needle=search.trim().toLowerCase()
    const matchesSearch=!needle || [account.display_name,account.company_name,account.username,account.id].some((value)=>value?.toLowerCase().includes(needle))
    return matchesSearch && (roleFilter==='all'||account.role===roleFilter) && (statusFilter==='all'||account.account_status===statusFilter)
  }),[data.accounts,search,roleFilter,statusFilter])

  function refreshAfter(result:{error?:string},success:string) {
    if(result.error) toast.error(result.error)
    else { toast.success(success); router.refresh() }
  }
  function verify(id:string,decision:'approved'|'rejected') {
    startTransition(async()=>refreshAfter(await reviewVerification(id,decision,notes[id]??''),`Verification ${decision}.`))
  }
  function report(id:string,decision:'reviewing'|'resolved'|'dismissed') {
    startTransition(async()=>refreshAfter(await reviewReport(id,decision,notes[id]??''),`Report marked ${decision}.`))
  }
  function accountAction(account:Account,action:'warn'|'suspend'|'temporary_ban'|'restore') {
    const reason=notes[account.id]??''
    if(reason.trim().length<3){toast.error('Add a reason before applying an account action.');return}
    startTransition(async()=>refreshAfter(
      await applyAccountAction(account.id,action,reason,durations[account.id]??24),
      action==='warn'?'Warning issued.':action==='suspend'?'Account suspended.':action==='temporary_ban'?'Temporary ban applied.':'Account restored.'
    ))
  }
  function submitDeletion() {
    if(!deleteTarget)return
    startTransition(async()=>{
      const result=await scheduleAccountDeletion(deleteTarget.id,deleteReason,deletePassword,deleteConfirmation)
      if(result.error){toast.error(result.error);return}
      toast.success('Deletion scheduled. The account is restricted during the 24-hour grace period.')
      setDeleteTarget(null);setDeletePassword('');setDeleteConfirmation('');setDeleteReason('')
      router.refresh()
    })
  }
  function cancelDeletion(request:DeletionRequest) {
    if(!window.confirm(`Cancel the pending deletion for ${request.username?`@${request.username}`:request.display_name||'this account'}?`))return
    startTransition(async()=>refreshAfter(await cancelAccountDeletion(request.id,'Deletion cancelled by administrator.'),'Deletion cancelled; previous account status restored.'))
  }
  function sendMessage() {
    if(!messageTitle.trim()||!messageBody.trim()){toast.error('Add a title and message first.');return}
    if(!window.confirm('Send this in-app message to every active account matching these filters?'))return
    startTransition(async()=>{
      const result=await sendAdminAnnouncement({title:messageTitle,body:messageBody,audienceRole:messageRole,verifiedOnly,publishedOnly})
      if(result.error){toast.error(result.error);return}
      toast.success(`Message sent to ${result.recipientCount??0} account(s).`)
      setMessageTitle('');setMessageBody('');router.refresh()
    })
  }

  const stats = [
    {label:'Creators',value:data.stats.creators,icon:Users,tint:'bg-orange-100 text-orange-700'},
    {label:'Brands',value:data.stats.brands,icon:Building2,tint:'bg-blue-100 text-blue-700'},
    {label:'Published creators',value:data.stats.published_creators,icon:BadgeCheck,tint:'bg-lime-100 text-lime-800'},
    {label:'Briefs',value:data.stats.briefs,icon:BriefcaseBusiness,tint:'bg-violet-100 text-violet-700'},
    {label:'Invitations',value:data.stats.invitations,icon:Activity,tint:'bg-amber-100 text-amber-800'},
    {label:'Conversations',value:data.stats.active_conversations,icon:MessageSquare,tint:'bg-sky-100 text-sky-700'},
    {label:'Restricted accounts',value:data.stats.suspended_accounts,icon:Ban,tint:'bg-red-100 text-red-700'},
    {label:'Pending deletions',value:data.stats.pending_deletions,icon:Trash2,tint:'bg-orange-100 text-orange-800'},
  ]

  return <div className="space-y-8">
    <header className="relative overflow-hidden rounded-[2rem] bg-ink p-7 text-paper sm:p-10">
      <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border border-white/10"/><div className="pointer-events-none absolute -right-1 top-0 h-52 w-52 rounded-full border border-dashed border-lime/40"/>
      <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div>
        <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.25em] text-lime"><ShieldCheck size={14}/> Owner control room</div>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Admin <em className="text-lime">console.</em></h1>
        <p className="mt-3 max-w-xl text-sm text-white/65">Manage trust, reports and account safety from one private workspace.</p>
      </div><div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs text-white/70"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-lime"/> Privileged session<div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-white/40">Admin role verified on server</div></div></div>
    </header>

    <nav className="flex gap-2 overflow-x-auto border-b border-ink/10 pb-2" aria-label="Admin sections">
      {tabs.map((item)=><button key={item.id} type="button" onClick={()=>setTab(item.id)} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition ${tab===item.id?'bg-ink text-paper':'text-muted hover:bg-ink/5 hover:text-ink'}`}><item.icon size={14}/>{item.label}
        {item.id==='verification'&&data.verifications.length>0&&<Count value={data.verifications.length}/>}
        {item.id==='moderation'&&data.reports.length>0&&<Count value={data.reports.length}/>}
        {item.id==='deletions'&&data.deletion_requests.length>0&&<Count value={data.deletion_requests.length}/>}
      </button>)}
    </nav>

    {tab==='overview'&&<section className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{stats.map((item,index)=><motion.article key={item.label} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{delay:index*.035}} className="rounded-3xl border border-ink/10 bg-card p-5"><div className="flex items-center justify-between"><span className="text-xs text-muted">{item.label}</span><span className={`rounded-xl p-2 ${item.tint}`}><item.icon size={16}/></span></div><div className="mt-5 font-display text-4xl">{item.value.toLocaleString('en-IN')}</div></motion.article>)}</div>
      <div className="grid gap-4 md:grid-cols-3">
        <QueueCard title="Creator verification" count={data.verifications.length} description="Requests waiting for review" onClick={()=>setTab('verification')} icon={<BadgeCheck size={25} className="text-vermilion"/>}/>
        <QueueCard title="Profile reports" count={data.reports.length} description="Open or in-progress reports" onClick={()=>setTab('moderation')} icon={<Flag size={25} className="text-vermilion"/>}/>
        <QueueCard title="Deletion requests" count={data.deletion_requests.length} description="Accounts in the 24-hour grace period" onClick={()=>setTab('deletions')} icon={<Clock3 size={25} className="text-vermilion"/>}/>
      </div>
      <div className="rounded-3xl border border-amber-300/60 bg-amber-50 p-5 text-sm text-amber-950"><div className="flex items-center gap-2 font-semibold"><AlertTriangle size={17}/> Account deletion safety</div><p className="mt-2 text-xs leading-5">Deletion is never immediate. The account is restricted as soon as deletion is scheduled, then the backend waits at least 24 hours before processing it. The scheduled job runs daily, so final deletion can happen later than the 24-hour minimum.</p></div>
    </section>}

    {tab==='messages'&&<section className="space-y-5">
      <SectionHeading title="Send an announcement" subtitle="Send an in-app notification to a filtered group of active creators and brands. The estimate uses the latest 200 loaded accounts; the server sends to every matching account." count={data.accounts.filter((a)=>a.account_status==='active'&&(messageRole==='all'||a.role===messageRole)&&(!verifiedOnly||a.verification_status==='approved')&&(!publishedOnly||a.is_published===true)).length}/>
      <div className="rounded-3xl border border-ink/10 bg-card p-5 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold">Audience<select value={messageRole} onChange={(event)=>{const next=event.target.value as 'all'|'creator'|'brand';setMessageRole(next);if(next==='brand'){setVerifiedOnly(false);setPublishedOnly(false)}}} className="mt-2 w-full rounded-xl border border-ink/15 bg-paper px-3 py-3 text-sm"><option value="all">All users</option><option value="creator">Creators only</option><option value="brand">Brands only</option></select></label>
          <div className="rounded-xl bg-paper p-3 text-xs text-muted">Recipients are active accounts only. Admin accounts and suspended or pending-deletion accounts are excluded.</div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={verifiedOnly} disabled={messageRole==='brand'} onChange={(event)=>setVerifiedOnly(event.target.checked)} className="accent-ink"/> Verified creators only</label>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={publishedOnly} disabled={messageRole==='brand'} onChange={(event)=>setPublishedOnly(event.target.checked)} className="accent-ink"/> Published creator profiles only</label>
        </div>
        <label className="mt-5 block text-xs font-semibold">Message title<input value={messageTitle} onChange={(event)=>setMessageTitle(event.target.value)} maxLength={120} placeholder="Important update from SNAKALP" className="mt-2 w-full rounded-xl border border-ink/15 bg-paper px-3 py-3 text-sm outline-none focus:border-vermilion"/></label>
        <label className="mt-4 block text-xs font-semibold">Message<textarea value={messageBody} onChange={(event)=>setMessageBody(event.target.value)} maxLength={500} rows={4} placeholder="Write a concise announcement..." className="mt-2 w-full rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion"/><span className="mt-1 block text-right font-mono text-[10px] text-muted">{messageBody.length}/500</span></label>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">Matches in the loaded account sample: <strong className="text-ink">{data.accounts.filter((a)=>a.account_status==='active'&&(messageRole==='all'||a.role===messageRole)&&(!verifiedOnly||a.verification_status==='approved')&&(!publishedOnly||a.is_published===true)).length}</strong> accounts. The server calculates the actual recipient count at send time.</p><button type="button" disabled={busy||messageTitle.trim().length<3||messageBody.trim().length<3} onClick={sendMessage} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-semibold text-paper disabled:opacity-40"><Send size={14}/>{busy?'Sending…':'Send message'}</button></div>
      </div>
    </section>}

    {tab==='verification'&&<section className="space-y-4"><SectionHeading title="Creator verification" subtitle="Review evidence notes and decide whether a creator receives verification." count={data.verifications.length}/>
      {data.verifications.length===0?<Empty text="No pending verification requests."/>:data.verifications.map((item)=><article key={item.id} className="rounded-3xl border border-ink/10 bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-2xl">{item.username?`@${item.username}`:item.display_name||'Creator'}</h3><p className="mt-1 text-xs text-muted">{item.headline||'No headline provided'} · {item.is_published?'Published profile':'Unpublished profile'}</p></div><StatusPill status="pending"/></div>
        <p className="mt-4 whitespace-pre-wrap text-sm text-ink/75">{item.note||'No additional evidence note submitted.'}</p>
        <textarea value={notes[item.id]??''} onChange={(event)=>setNotes((prev)=>({...prev,[item.id]:event.target.value}))} placeholder="Internal review note (optional)" className="mt-4 min-h-20 w-full rounded-2xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion"/>
        <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>verify(item.id,'approved')} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-paper disabled:opacity-50"><Check size={14}/> Approve</button><button disabled={busy} onClick={()=>verify(item.id,'rejected')} className="inline-flex items-center gap-2 rounded-full border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 disabled:opacity-50"><X size={14}/> Reject</button></div>
      </article>)}
    </section>}

    {tab==='moderation'&&<section className="space-y-4"><SectionHeading title="Report review" subtitle="Investigate creator profile reports and record a clear moderation outcome." count={data.reports.length}/>
      {data.reports.length===0?<Empty text="No open reports. New creator profile reports will appear here."/>:data.reports.map((item)=><article key={item.id} className="rounded-3xl border border-ink/10 bg-card p-5">
        <div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">{item.reason}</h3><p className="mt-1 text-xs text-muted">Reported: {item.target_name||'Unavailable'} · Submitted by: {item.reporter_name||'Deleted account'}</p></div><StatusPill status={item.status}/></div>
        <p className="mt-3 whitespace-pre-wrap text-sm text-ink/70">{item.details||'No additional details.'}</p>
        <textarea value={notes[item.id]??''} onChange={(event)=>setNotes((prev)=>({...prev,[item.id]:event.target.value}))} placeholder="Internal moderation note" className="mt-4 min-h-16 w-full rounded-2xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion"/>
        <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={()=>report(item.id,'reviewing')} className="rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold disabled:opacity-50">Mark reviewing</button><button disabled={busy} onClick={()=>report(item.id,'resolved')} className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50">Resolve</button><button disabled={busy} onClick={()=>report(item.id,'dismissed')} className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">Dismiss</button></div>
      </article>)}
    </section>}

    {tab==='accounts'&&<section className="space-y-4"><SectionHeading title="Account safety" subtitle="Warn accounts, suspend them, apply a time-limited ban, restore access or schedule permanent deletion." count={visibleAccounts.length}/>
      <div className="grid gap-3 rounded-3xl border border-ink/10 bg-card p-4 md:grid-cols-[1fr_170px_190px]"><label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search name, username or account ID" className="w-full rounded-xl border border-ink/15 bg-paper py-2.5 pl-9 pr-3 text-xs outline-none focus:border-vermilion"/></label><select value={roleFilter} onChange={(event)=>setRoleFilter(event.target.value)} className="rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-xs"><option value="all">All roles</option><option value="creator">Creators</option><option value="brand">Brands</option></select><select value={statusFilter} onChange={(event)=>setStatusFilter(event.target.value)} className="rounded-xl border border-ink/15 bg-paper px-3 py-2.5 text-xs"><option value="all">All account states</option><option value="active">Active</option><option value="suspended">Suspended / banned</option><option value="pending_deletion">Pending deletion</option></select></div>
      {visibleAccounts.length===0?<Empty text="No accounts match these filters."/>:visibleAccounts.map((account)=><article key={account.id} className="rounded-3xl border border-ink/10 bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-2xl">{account.username?`@${account.username}`:account.display_name||account.company_name||'Unnamed account'}</h3><span className="rounded-full bg-ink/5 px-2.5 py-1 text-[9px] font-mono uppercase">{account.role}</span><StatusPill status={account.account_status==='suspended'&&account.suspended_until&&new Date(account.suspended_until).getTime()<=Date.now()?'suspension expired':account.account_status}/></div><p className="mt-1 break-all font-mono text-[9px] text-muted">{account.id}</p><p className="mt-1 text-[10px] text-muted">{account.account_warning_count} warning(s) · Joined {new Date(account.created_at).toLocaleDateString()}</p>{account.suspension_reason&&<p className="mt-2 max-w-2xl text-xs text-muted">Reason: {account.suspension_reason}{account.suspended_until?` · Until ${new Date(account.suspended_until).toLocaleString()}`:''}</p>}</div></div>
        {account.account_status!=='pending_deletion'&&<>
          <label className="mt-4 block text-[10px] font-semibold text-muted">Reason / internal note<textarea value={notes[account.id]??''} onChange={(event)=>setNotes((prev)=>({...prev,[account.id]:event.target.value}))} maxLength={1000} rows={2} placeholder="Required for warning, suspension or ban" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-paper p-3 text-xs outline-none focus:border-vermilion"/></label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button disabled={busy} onClick={()=>accountAction(account,'warn')} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 px-3.5 py-2 text-[10px] font-semibold text-amber-900 disabled:opacity-50"><AlertTriangle size={13}/> Warn</button>
            <button disabled={busy||account.account_status==='suspended'} onClick={()=>accountAction(account,'suspend')} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3.5 py-2 text-[10px] font-semibold text-red-700 disabled:opacity-40"><Ban size={13}/> Suspend indefinitely</button>
            <select aria-label="Temporary ban duration" value={durations[account.id]??24} onChange={(event)=>setDurations((prev)=>({...prev,[account.id]:Number(event.target.value)}))} className="rounded-full border border-ink/15 bg-paper px-3 py-2 text-[10px]"><option value={1}>1 hour</option><option value={24}>24 hours</option><option value={72}>3 days</option><option value={168}>7 days</option><option value={720}>30 days</option><option value={2160}>90 days</option><option value={8760}>365 days</option></select>
            <button disabled={busy} onClick={()=>accountAction(account,'temporary_ban')} className="rounded-full bg-ink px-3.5 py-2 text-[10px] font-semibold text-paper disabled:opacity-50">Apply temporary ban</button>
            {account.account_status==='suspended'&&<button disabled={busy} onClick={()=>accountAction(account,'restore')} className="inline-flex items-center gap-1.5 rounded-full border border-lime-600/30 px-3.5 py-2 text-[10px] font-semibold text-green-800 disabled:opacity-50"><RotateCcw size={13}/> Restore</button>}
            <button disabled={busy} onClick={()=>{setDeleteTarget(account);setDeleteReason('');setDeletePassword('');setDeleteConfirmation('')}} className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-3.5 py-2 text-[10px] font-semibold text-red-800 disabled:opacity-50"><Trash2 size={13}/> Schedule permanent deletion</button>
          </div>
        </>}
        {account.account_status==='pending_deletion'&&<p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Deletion is pending. Use the Deletion queue tab to cancel it before the scheduled job processes it.</p>}
      </article>)}
    </section>}

    {tab==='deletions'&&<section className="space-y-4"><SectionHeading title="24-hour deletion queue" subtitle="Accounts are restricted immediately, but permanent deletion cannot run before the scheduled 24-hour grace period." count={data.deletion_requests.length}/>
      {data.deletion_requests.length===0?<Empty text="No accounts are waiting for deletion."/>:data.deletion_requests.map((item)=><article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-300/60 bg-card p-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-xl">{item.username?`@${item.username}`:item.display_name||item.company_name||'Account'}</h3><StatusPill status="pending deletion"/></div><p className="mt-1 break-all font-mono text-[9px] text-muted">{item.target_auth_user_id}</p><p className="mt-2 text-xs text-muted">Scheduled: {new Date(item.scheduled_for).toLocaleString('en-IN')}</p>{item.reason&&<p className="mt-1 text-xs text-muted">Reason: {item.reason}</p>}</div><button disabled={busy} onClick={()=>cancelDeletion(item)} className="rounded-full border border-ink/15 px-4 py-2.5 text-xs font-semibold disabled:opacity-50">Cancel deletion</button></article>)}
      <p className="rounded-2xl bg-paper p-4 text-xs leading-5 text-muted">The scheduled job runs once per day. This guarantees the 24-hour minimum but deletion may occur later depending on when the request was created.</p>
    </section>}

    {tab==='audit'&&<section className="space-y-4"><SectionHeading title="Administrative audit log" subtitle="A chronological record of verification, reports and account-safety decisions." count={data.audit.length}/>
      {data.audit.length===0?<Empty text="No admin actions recorded yet."/>:<div className="overflow-hidden rounded-3xl border border-ink/10 bg-card">{data.audit.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/5 p-4 last:border-0"><div><p className="text-sm font-semibold">{item.action.replaceAll('_',' ')}</p><p className="font-mono text-[10px] text-muted">{item.target_type} · {item.target_id||'—'}</p>{typeof item.details?.reason==='string'&&<p className="mt-1 text-xs text-muted">{item.details.reason}</p>}{typeof item.details?.title==='string'&&<p className="mt-1 text-xs text-muted">{item.details.title} · {typeof item.details?.recipient_count==='number'?`${item.details.recipient_count} recipients`:''}</p>}</div><time className="text-[10px] text-muted">{new Date(item.created_at).toLocaleString()}</time></div>)}</div>}
    </section>}

    {deleteTarget&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/65 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="delete-account-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[2rem] border border-red-200 bg-card p-6 shadow-2xl sm:p-8">
        <div className="flex items-start gap-3"><div className="rounded-xl bg-red-100 p-3 text-red-800"><LockKeyhole size={20}/></div><div><p className="font-mono text-[9px] uppercase tracking-[.18em] text-red-700">Destructive action</p><h2 id="delete-account-title" className="mt-1 font-display text-3xl">Schedule permanent deletion</h2></div></div>
        <p className="mt-4 text-sm leading-6 text-muted">This will immediately restrict <strong className="text-ink">{deleteTarget.username?`@${deleteTarget.username}`:deleteTarget.display_name||deleteTarget.company_name||'this account'}</strong>. The account and its Auth user will only be permanently deleted after at least 24 hours. You can cancel the request from the deletion queue before processing.</p>
        <div className="mt-4 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs leading-5 text-amber-950"><strong>Important:</strong> This is irreversible after processing. Related profile, portfolio, brief and message data may be removed by database foreign-key cascades.</div>
        <label className="mt-5 block text-xs font-semibold">Reason for deletion<textarea value={deleteReason} onChange={(event)=>setDeleteReason(event.target.value)} maxLength={1000} rows={2} placeholder="Why is this account being removed?" className="mt-2 w-full rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion"/></label>
        <label className="mt-4 block text-xs font-semibold">Re-enter your admin password<input type="password" autoComplete="current-password" value={deletePassword} onChange={(event)=>setDeletePassword(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion" placeholder="Admin account password"/></label>
        <label className="mt-4 block text-xs font-semibold">Type <span className="font-mono text-red-700">DELETE</span> to confirm<input value={deleteConfirmation} onChange={(event)=>setDeleteConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-ink/15 bg-paper p-3 text-sm outline-none focus:border-vermilion" placeholder="DELETE"/></label>
        <div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={()=>setDeleteTarget(null)} className="rounded-full border border-ink/15 px-5 py-3 text-xs font-semibold">Cancel</button><button type="button" disabled={busy||!deletePassword||deleteConfirmation!=='DELETE'} onClick={submitDeletion} className="inline-flex items-center gap-2 rounded-full bg-red-700 px-5 py-3 text-xs font-semibold text-white disabled:opacity-40"><Trash2 size={14}/>{busy?'Verifying…':'Schedule deletion'}</button></div>
      </section>
    </div>}
  </div>
}

function Count({value}:{value:number}){return <span className="rounded-full bg-vermilion px-1.5 py-0.5 text-[9px] text-white">{value}</span>}
function SectionHeading({title,subtitle,count}:{title:string;subtitle:string;count:number}){return <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-3xl">{title}</h2><p className="mt-1 max-w-2xl text-xs text-muted">{subtitle}</p></div><span className="rounded-full border border-ink/10 px-3 py-1.5 font-mono text-[10px] text-muted">{count} records</span></div>}
function Empty({text}:{text:string}){return <div className="rounded-3xl border border-dashed border-ink/20 bg-card px-6 py-12 text-center"><Eye className="mx-auto text-muted" size={24}/><p className="mt-3 text-sm text-muted">{text}</p></div>}
function StatusPill({status}:{status:string}){const danger=['suspended','pending_deletion','rejected','dismissed'].includes(status.toLowerCase().replaceAll(' ','_'));const good=['active','approved','resolved'].includes(status.toLowerCase());return <span className={`rounded-full px-3 py-1 text-[9px] font-semibold capitalize ${danger?'bg-red-100 text-red-800':good?'bg-lime-100 text-lime-900':'bg-amber-100 text-amber-900'}`}>{status.replaceAll('_',' ')}</span>}
function QueueCard({title,count,description,onClick,icon}:{title:string;count:number;description:string;onClick:()=>void;icon:ReactNode}){return <button type="button" onClick={onClick} className="rounded-3xl border border-ink/10 bg-card p-5 text-left transition hover:-translate-y-0.5 hover:border-ink/30"><div className="flex items-center justify-between">{icon}<span className="font-display text-3xl">{count}</span></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-1 text-xs text-muted">{description}</p><span className="mt-4 inline-block text-xs font-semibold text-vermilion">Open queue →</span></button>}
