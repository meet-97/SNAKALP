'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, LockKeyhole, Send, ShieldCheck, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { getConversation, sendMessage } from '@/app/phase8/actions'
import type { ChatMessage, ConversationItem } from '@/app/phase8/actions'

export default function ChatClient({ conversationId }: { conversationId: string }) {
  const [conversation, setConversation] = useState<ConversationItem | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, startTransition] = useTransition()
  const bottomRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    const result = await getConversation(conversationId)
    if (result.error) toast.error(result.error)
    if (result.data) {
      setConversation(result.data.conversation)
      setMessages(result.data.messages)
    }
    setLoading(false)
  }, [conversationId])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, busy])

  function submit(e?: FormEvent) {
    e?.preventDefault()
    const value = body.trim()
    if (!value || busy) return
    startTransition(async () => {
      const result = await sendMessage(conversationId, value)
      if (result.error) { toast.error(result.error); return }
      setBody('')
      await refresh()
    })
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <main className="min-h-screen bg-paper px-3 py-6 text-ink sm:px-6 sm:py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex min-h-[78vh] max-w-4xl flex-col overflow-hidden rounded-[2rem] border border-[#e8e0d2] bg-card shadow-[0_30px_80px_-55px_rgba(20,17,15,.55)]">
        <header className="relative overflow-hidden border-b border-ink/10 p-5 sm:p-7">
          <motion.div aria-hidden className="pointer-events-none absolute -right-12 -top-24 h-56 w-56 rounded-full border border-vermilion/10" animate={{ rotate: 360 }} transition={{ duration: 38, repeat: Infinity, ease: 'linear' }} />
          <Link href="/messages" className="relative inline-flex items-center gap-2 text-xs text-muted transition hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> All messages</Link>
          <div className="relative mt-5 flex items-start justify-between gap-3">
            <div><p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-vermilion"><LockKeyhole className="h-3 w-3" /> Private project room</p><h1 className="mt-2 font-display text-3xl sm:text-4xl">{conversation?.brief?.title ?? 'Project chat'}</h1><p className="mt-2 text-xs text-muted">You are talking with <strong className="text-ink">{conversation?.counterpart_role ?? 'a participant'}</strong> · identities remain masked</p></div>
            <motion.div animate={{ rotate: [0, -6, 6, 0], scale: [1, 1.05, 1] }} transition={{ duration: 5, repeat: Infinity }} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime"><ShieldCheck className="h-6 w-6" /></motion.div>
          </div>
          <div className="relative mt-5 flex items-start gap-3 rounded-2xl border border-lime/30 bg-lime/20 px-4 py-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink" /><p className="text-[11px] leading-5 text-ink/75">Keep collaboration on SNAKALP. Phone numbers, email addresses, external links and social handles are blocked to protect both participants.</p></div>
        </header>

        <section aria-label="Conversation messages" className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_1px_1px,rgba(20,17,15,.045)_1px,transparent_0)] bg-[length:22px_22px] p-4 sm:p-6">
          {loading ? <div className="flex h-40 items-center justify-center"><motion.div animate={{ rotate: 360 }} transition={{ duration: .8, repeat: Infinity, ease: 'linear' }} className="h-7 w-7 rounded-full border-2 border-ink/15 border-t-vermilion" /></div> : messages.length === 0 ? <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex min-h-64 flex-col items-center justify-center text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime/60"><Sparkles className="h-6 w-6" /></div><h2 className="mt-4 font-display text-2xl">Start the collaboration.</h2><p className="mt-2 max-w-sm text-xs leading-5 text-muted">Say hello, clarify the brief, or align on the first milestone. Your messages stay inside this private project room.</p></motion.div> : <div className="space-y-4">
            <AnimatePresence initial={false}>
              {messages.map((message, index) => (
                <motion.div key={message.id} layout initial={{ opacity: 0, y: 16, scale: .97, x: message.mine ? 14 : -14 }} animate={{ opacity: 1, y: 0, scale: 1, x: 0 }} exit={{ opacity: 0, scale: .96 }} transition={{ type: 'spring', stiffness: 360, damping: 28, delay: Math.min(index, 8) * .025 }} className={`flex ${message.mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[88%] rounded-[1.35rem] px-4 py-3 shadow-sm sm:max-w-[78%] ${message.mine ? 'rounded-br-md bg-ink text-paper' : 'rounded-bl-md border border-ink/10 bg-card text-ink'}`}>
                    <p className={`mb-1.5 font-mono text-[9px] uppercase tracking-wider ${message.mine ? 'text-lime/75' : 'text-vermilion'}`}>{message.mine ? 'You' : conversation?.counterpart_role ?? 'Participant'}</p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
                    <p className={`mt-2 flex items-center justify-end gap-1.5 font-mono text-[8px] ${message.mine ? 'text-paper/45' : 'text-muted'}`}>{new Date(message.created_at).toLocaleString()}{message.mine && <Check className="h-3 w-3 text-lime" />}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>}
          <AnimatePresence>{busy && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex justify-end"><div className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-3"><span className="sr-only">Sending message</span>{[0, 1, 2].map((dot) => <motion.span key={dot} className="h-1.5 w-1.5 rounded-full bg-lime" animate={{ y: [0, -4, 0], opacity: [.45, 1, .45] }} transition={{ duration: .7, repeat: Infinity, delay: dot * .13 }} />)}</div></motion.div>}</AnimatePresence>
          <div ref={bottomRef} />
        </section>

        <form onSubmit={submit} className="border-t border-ink/10 bg-card p-4 sm:p-5">
          <div className="flex items-end gap-2 rounded-[1.5rem] border border-ink/15 bg-paper p-2 transition focus-within:border-vermilion focus-within:shadow-[0_0_0_3px_rgba(232,67,26,.08)]">
            <textarea value={body} onChange={(event) => setBody(event.target.value)} onKeyDown={handleComposerKeyDown} maxLength={2000} rows={2} placeholder="Write a project message… (Enter to send)" className="min-h-12 flex-1 resize-none border-0 bg-transparent px-3 py-2 text-sm leading-6 shadow-none outline-none ring-0 placeholder:text-muted/70 focus:border-0 focus:shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0" />
            <motion.button type="submit" whileHover={{ scale: 1.06, rotate: -4 }} whileTap={{ scale: .92 }} disabled={busy || !body.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-paper transition hover:bg-vermilion disabled:cursor-not-allowed disabled:opacity-35" aria-label="Send message"><Send className="h-4 w-4" /></motion.button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1"><p className="text-[10px] text-muted">Shift + Enter for a new line · No contact details or external links</p><p className={`font-mono text-[9px] ${body.length > 1800 ? 'text-vermilion' : 'text-muted'}`}>{body.length}/2000</p></div>
        </form>
      </motion.div>
    </main>
  )
}
