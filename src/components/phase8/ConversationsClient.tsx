'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { listMyConversations } from '@/app/phase8/actions'
import type { ConversationItem } from '@/app/phase8/actions'
export default function ConversationsClient() {
 const [items,setItems]=useState<ConversationItem[]>([]); const [loading,setLoading]=useState(true)
 useEffect(()=>{ void listMyConversations().then(r=>{if(r.error)toast.error(r.error);else setItems(r.data);setLoading(false)}) },[])
 return <main className="min-h-screen bg-paper px-4 py-10 text-ink sm:px-6"><div className="mx-auto max-w-4xl"><p className="font-mono text-[10px] uppercase tracking-[.2em] text-vermilion">Private workspace</p><h1 className="mt-2 font-display text-5xl sm:text-6xl">Messages<span className="text-vermilion">.</span></h1><p className="mt-3 text-sm text-muted">Project conversations are opened only after a creator accepts an invitation. Participants appear as Brand and Creator to keep personal identities private.</p>
 {loading?<p className="mt-10 text-sm text-muted">Loading conversations…</p>:items.length===0?<div className="mt-10 rounded-3xl border border-dashed border-[#d3cabb] bg-card p-10 text-center"><MessageCircle className="mx-auto h-8 w-8 text-muted"/><h2 className="mt-4 font-display text-2xl">No conversations yet</h2><p className="mt-2 text-sm text-muted">Accepted project invitations will create a conversation here.</p></div>:<div className="mt-8 space-y-3">{items.map(item=><Link key={item.id} href={`/messages/${item.id}`} className="flex items-center justify-between gap-4 rounded-2xl border border-[#e8e0d2] bg-card p-5 transition hover:border-ink/30"><div><span className="font-mono text-[9px] uppercase tracking-widest text-vermilion">{item.counterpart_role} · Private project chat</span><h2 className="mt-1 font-display text-2xl">{item.brief?.title??'Project conversation'}</h2><p className="mt-1 text-xs text-muted">Last activity {new Date(item.last_message_at).toLocaleString()}</p></div><MessageCircle className="h-5 w-5 shrink-0"/></Link>)}</div>}</div></main>
}
