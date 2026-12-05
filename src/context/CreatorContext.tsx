'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { listPublishedCreators } from '@/app/creators/actions'
import type { Creator } from '@/types'

type CreatorContextValue = {
  creators: Creator[]
  loading: boolean
  error: string | null
  refreshCreators: () => Promise<void>
}

const CreatorContext = createContext<CreatorContextValue | null>(null)

export function CreatorProvider({ children }: { children: ReactNode }) {
  const [creators, setCreators] = useState<Creator[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refreshCreators = useCallback(async () => {
    setLoading(true)
    const result = await listPublishedCreators()
    if (result.error) {
      setError(result.error)
      setCreators([])
    } else {
      setError(null)
      setCreators(result.data)
    }
    setLoading(false)
  }, [])

  useEffect(() => { void refreshCreators() }, [refreshCreators])

  const value = useMemo(() => ({ creators, loading, error, refreshCreators }), [creators, loading, error, refreshCreators])
  return <CreatorContext.Provider value={value}>{children}</CreatorContext.Provider>
}

export function useCreators(): CreatorContextValue {
  const value = useContext(CreatorContext)
  if (!value) throw new Error('useCreators must be used inside <CreatorProvider>.')
  return value
}
