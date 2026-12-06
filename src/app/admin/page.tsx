import type { Metadata } from 'next'
import { Suspense } from 'react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import AdminDashboard, { type AdminDashboardData } from '@/components/admin/AdminDashboard'

export const metadata: Metadata = { title: 'Admin Console - SNAKALP' }

async function AdminData() {
  await requireRole(['admin'])
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_get_dashboard')
  if (error) {
    return <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
      Could not load the admin dashboard: {error.message}. Confirm that the Phase 9 and Phase 10 SQL migrations have been applied.
    </div>
  }
  return <AdminDashboard data={data as AdminDashboardData} />
}

export default function AdminPage() {
  return <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <Suspense fallback={<div className="min-h-[60vh] animate-pulse rounded-3xl bg-black/5" />}>
      <AdminData />
    </Suspense>
  </div>
}
