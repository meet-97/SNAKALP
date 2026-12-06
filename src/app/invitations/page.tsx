import { Suspense } from 'react'
import InvitationsClient from '@/components/phase8/InvitationsClient'

export default function InvitationsPage() {
  return <Suspense fallback={<main className="min-h-[60vh] bg-paper" />}><InvitationsClient /></Suspense>
}
