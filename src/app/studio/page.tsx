import type { Metadata } from 'next'
import { Suspense } from 'react'
import StudioEditor from '@/components/studio/StudioEditor'
import { requireRole } from '@/lib/auth'
import { getStudioData } from '@/lib/studio'

export const metadata: Metadata = {
  title: 'Studio - SNAKALP',
}

async function Gate() {
  const user = await requireRole(['creator', 'admin'])
  const data = await getStudioData(user.id)
  return <StudioEditor data={data} />
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <Gate />
    </Suspense>
  )
}
