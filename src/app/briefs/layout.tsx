import { Suspense, type ReactNode } from 'react'
import { requireRole } from '@/lib/auth'

async function BrandGate({ children }: { children: ReactNode }) {
  await requireRole(['brand'])
  return <>{children}</>
}

export default function BriefsLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-8">
    <Suspense fallback={<div className="min-h-[60vh] animate-pulse rounded-3xl bg-black/5" />}>
      <BrandGate>{children}</BrandGate>
    </Suspense>
  </div>
}
