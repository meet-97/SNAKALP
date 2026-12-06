
import { Suspense } from 'react'
import ChatClient from '@/components/phase8/ChatClient'

type ChatPageProps = {
  params: Promise<{ id: string }>
}

async function ChatContent({ params }: ChatPageProps) {
  const { id } = await params

  return <ChatClient conversationId={id} />
}

export default function ChatPage({ params }: ChatPageProps) {
  return (
    <Suspense
      fallback={<main className="min-h-[60vh] bg-paper" />}
    >
      <ChatContent params={params} />
    </Suspense>
  )
}
