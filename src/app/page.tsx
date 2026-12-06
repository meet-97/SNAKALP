import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import HomeView from '@/components/home/HomeView'
import { getCurrentUser } from '@/lib/auth'
import { hasUsername } from '@/lib/studio'

async function HomeLoader() {
  const user = await getCurrentUser()
  if (user && !user.role) redirect('/welcome')

  const name = user ? user.displayName || user.companyName || user.email || 'there' : ''
  const withUsername = user && user.role === 'creator' ? await hasUsername(user.id) : undefined
  return <HomeView viewer={user ? { name, role: user.role, hasUsername: withUsername } : null} />
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <HomeLoader />
    </Suspense>
  )
}
