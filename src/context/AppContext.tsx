'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { toast } from 'sonner'
import { addCreatorToBrief, assignBriefCreator, createBrief, listMyBriefs, updateBriefStatus } from '@/app/briefs/actions'
import type { AppContextValue, BriefDraft, BriefStatus, ProjectBrief } from '@/types'

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }): ReactElement {
  const [briefs, setBriefs] = useState<ProjectBrief[]>([])
  const [loading, setLoading] = useState(true)

  const refreshBriefs = useCallback(async () => {
    const result = await listMyBriefs()
    if (result.error) toast.error(result.error)
    else setBriefs(result.data)
    setLoading(false)
  }, [])

  useEffect(() => { void refreshBriefs() }, [refreshBriefs])

  const addBrief = useCallback(async (draft: BriefDraft): Promise<ProjectBrief | null> => {
    const result = await createBrief(draft)
    if (result.error || !result.data) {
      toast.error(result.error ?? 'Could not post the brief.')
      return null
    }
    setBriefs((current) => [result.data!, ...current])
    return result.data
  }, [])

  const shortlistCreator = useCallback(async (briefId: string, creatorId: string): Promise<boolean> => {
    const result = await addCreatorToBrief(briefId, creatorId)
    if (result.error) { toast.error(result.error); return false }
    toast.success('Creator invitation sent.')
    await refreshBriefs()
    return true
  }, [refreshBriefs])

  const assignCreator = useCallback(async (briefId: string, creatorId: string): Promise<void> => {
    const result = await assignBriefCreator(briefId, creatorId)
    if (result.error) { toast.error(result.error); return }
    toast.success('Creator assigned to this brief.')
    await refreshBriefs()
  }, [refreshBriefs])

  const setBriefStatus = useCallback(async (briefId: string, status: BriefStatus): Promise<void> => {
    const result = await updateBriefStatus(briefId, status)
    if (result.error) { toast.error(result.error); return }
    setBriefs((current) => current.map((brief) => brief.id === briefId ? { ...brief, status } : brief))
  }, [])

  const value = useMemo<AppContextValue>(() => ({
    briefs, loading, refreshBriefs, addBrief, shortlistCreator, assignCreator, setBriefStatus,
  }), [briefs, loading, refreshBriefs, addBrief, shortlistCreator, assignCreator, setBriefStatus])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppState(): AppContextValue {
  const context = useContext(AppContext)
  if (context === null) throw new Error('useAppState must be used inside <AppProvider>.')
  return context
}
