'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { clearSavedCreators, getWorkspaceRole, listSavedCreatorIds, toggleSavedCreator } from '@/app/saved-creators/actions'

export const MAX_COMPARE = 3

type WorkspaceValue = {
  role: 'brand' | 'creator' | 'admin' | null
  canManageCreators: boolean
  shortlist: string[]
  isShortlisted: (id: string) => boolean
  toggleShortlist: (id: string, label?: string) => Promise<void>
  clearShortlist: () => Promise<void>
  compare: string[]
  isComparing: (id: string) => boolean
  toggleCompare: (id: string) => void
  clearCompare: () => void
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<'brand' | 'creator' | 'admin' | null>(null)
  const [shortlist, setShortlist] = useState<string[]>([])
  const [compare, setCompare] = useState<string[]>([])
  const [pending, setPending] = useState<string[]>([])

  useEffect(() => {
    let active = true
    void Promise.all([getWorkspaceRole(), listSavedCreatorIds()]).then(([nextRole, result]) => {
      if (!active) return
      setRole(nextRole)
      if (nextRole === 'brand') {
        if (result.error) toast.error(result.error)
        setShortlist(result.data)
      } else {
        setShortlist([])
        setCompare([])
      }
    })
    return () => { active = false }
  }, [])

  const toggleShortlist = useCallback(async (id: string, label?: string) => {
    if (role !== 'brand') { toast.error('Only brand accounts can save creators.'); return }
    if (pending.includes(id)) return
    const shouldSave = !shortlist.includes(id)
    setPending((current) => [...current, id])
    const result = await toggleSavedCreator(id, shouldSave)
    setPending((current) => current.filter((item) => item !== id))
    if (result.error) {
      toast.error(result.error)
      return
    }
    setShortlist((current) => shouldSave ? [...current.filter((item) => item !== id), id] : current.filter((item) => item !== id))
    toast.success(shouldSave ? `Saved ${label ?? 'creator'}` : `Removed ${label ?? 'creator'} from saved creators`)
  }, [pending, shortlist, role])

  const clearShortlist = useCallback(async () => {
    if (role !== 'brand') return
    const result = await clearSavedCreators()
    if (result.error) { toast.error(result.error); return }
    setShortlist([])
    toast.success('Saved creators cleared')
  }, [role])

  const toggleCompare = useCallback((id: string) => {
    if (role !== 'brand') return
    setCompare((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= MAX_COMPARE) {
        toast(`You can compare up to ${MAX_COMPARE} creators at once`)
        return current
      }
      return [...current, id]
    })
  }, [role])

  const value = useMemo<WorkspaceValue>(() => ({
    role,
    canManageCreators: role === 'brand',
    shortlist,
    isShortlisted: (id) => shortlist.includes(id),
    toggleShortlist,
    clearShortlist,
    compare,
    isComparing: (id) => compare.includes(id),
    toggleCompare,
    clearCompare: () => setCompare([]),
  }), [role, shortlist, toggleShortlist, clearShortlist, compare, toggleCompare])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace must be used inside <WorkspaceProvider>')
  return value
}
