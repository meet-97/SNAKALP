import { Suspense } from 'react'
import ConversationsClient from '@/components/phase8/ConversationsClient'
export default function MessagesPage() { return <Suspense fallback={<main className="min-h-[60vh] bg-paper" />}><ConversationsClient /></Suspense> }
