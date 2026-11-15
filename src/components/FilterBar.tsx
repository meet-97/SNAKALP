'use client'

import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ALL_EXPERIENCE_LEVELS,
  ALL_SKILLS,
  ALL_SPECIALIZATIONS,
  ALL_TOOLS,
} from '@/data/options'
import { DEFAULT_FILTERS } from '@/lib/filters'
import { formatMoney } from '@/lib/format'
import type { CreatorFilters } from '@/types'

type GroupKey = 'tools' | 'skills' | 'specializations' | 'experienceLevels'

const GROUPS: { key: GroupKey; label: string; options: readonly string[] }[] = [
  { key: 'tools', label: 'Tools', options: ALL_TOOLS },
  { key: 'skills', label: 'Skills', options: ALL_SKILLS },
  { key: 'specializations', label: 'Specialty', options: ALL_SPECIALIZATIONS },
  { key: 'experienceLevels', label: 'Level', options: ALL_EXPERIENCE_LEVELS },
]

const RATE_MIN = 25
const RATE_MAX = 150

function Popover({
  label,
  count,
  open,
  onToggle,
  children,
}: {
  label: string
  count: number
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm transition ${
          count > 0 || open ? 'border-ink bg-ink text-paper' : 'border-ink/25 bg-card hover:border-ink'
        }`}
      >
        {label}
        {count > 0 && <span className="rounded-full bg-lime px-1.5 font-mono text-[10px] font-semibold text-ink">{count}</span>}
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-2 w-72 rounded-3xl border border-ink/10 bg-card p-2 shadow-[0_30px_60px_-30px_rgba(20,17,15,0.5)]">
          {children}
        </div>
      )}
    </div>
  )
}

export default function FilterBar({
  filters,
  onChange,
  resultCount,
}: {
  filters: CreatorFilters
  onChange: (filters: CreatorFilters) => void
  resultCount: number
}) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDown(event: MouseEvent) {
      if (barRef.current && !barRef.current.contains(event.target as Node)) setOpenKey(null)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenKey(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  function toggleValue(key: GroupKey, value: string) {
    const current = filters[key] as string[]
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
    onChange({ ...filters, [key]: next } as CreatorFilters)
  }

  const active: { key: GroupKey; value: string }[] = GROUPS.flatMap((g) =>
    (filters[g.key] as string[]).map((value) => ({ key: g.key, value }))
  )
  const hasRate = filters.maxHourlyRate !== null
  const anyActive = active.length > 0 || hasRate || filters.verifiedOnly || filters.searchText.trim() !== ''

  return (
    <div
      ref={barRef}
      className="sticky top-16 z-30 -mx-4 border-b border-ink/10 bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[14rem] flex-1">
          <span className="sr-only">Search creators</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={filters.searchText}
            onChange={(e) => onChange({ ...filters, searchText: e.target.value })}
            placeholder="Search creators, tools, skills..."
            className="w-full rounded-full border border-ink/25 bg-card py-2.5 pl-11 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-ink focus:ring-4 focus:ring-lime/60"
          />
        </label>

        {GROUPS.map((group) => {
          const selected = filters[group.key] as string[]
          return (
            <Popover
              key={group.key}
              label={group.label}
              count={selected.length}
              open={openKey === group.key}
              onToggle={() => setOpenKey(openKey === group.key ? null : group.key)}
            >
              <ul className="max-h-72 overflow-y-auto" role="listbox" aria-label={group.label} aria-multiselectable>
                {group.options.map((option) => {
                  const on = selected.includes(option)
                  return (
                    <li key={option}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={on}
                        onClick={() => toggleValue(group.key, option)}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left text-sm hover:bg-ink/5"
                      >
                        {option}
                        <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${on ? 'border-ink bg-ink text-lime' : 'border-ink/25'}`}>
                          {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Popover>
          )
        })}

        <Popover
          label={hasRate ? `Up to ${formatMoney(filters.maxHourlyRate ?? RATE_MAX)}/hr` : 'Rate'}
          count={0}
          open={openKey === 'rate'}
          onToggle={() => setOpenKey(openKey === 'rate' ? null : 'rate')}
        >
          <div className="p-3">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Max per hour</span>
              <span className="font-display text-2xl">{hasRate ? formatMoney(filters.maxHourlyRate ?? RATE_MAX) : 'Any'}</span>
            </div>
            <input
              type="range"
              min={RATE_MIN}
              max={RATE_MAX}
              step={5}
              value={filters.maxHourlyRate ?? RATE_MAX}
              onChange={(e) => onChange({ ...filters, maxHourlyRate: Number(e.target.value) })}
              aria-label="Maximum hourly rate"
              className="mt-4 w-full accent-ink"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
              <span>{formatMoney(RATE_MIN)}</span>
              <span>{formatMoney(RATE_MAX)}</span>
            </div>
            {hasRate && (
              <button type="button" onClick={() => onChange({ ...filters, maxHourlyRate: null })} className="mt-3 text-sm font-semibold underline-offset-4 hover:underline">
                Remove limit
              </button>
            )}
          </div>
        </Popover>

        <button
          type="button"
          onClick={() => onChange({ ...filters, verifiedOnly: !filters.verifiedOnly })}
          aria-pressed={filters.verifiedOnly}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm transition ${
            filters.verifiedOnly ? 'border-ink bg-lime text-ink' : 'border-ink/25 bg-card hover:border-ink'
          }`}
        >
          {filters.verifiedOnly && <Check className="h-3.5 w-3.5" aria-hidden />} Verified
        </button>
      </div>

      {anyActive && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {active.map(({ key, value }) => (
            <button
              key={`${key}-${value}`}
              type="button"
              onClick={() => toggleValue(key, value)}
              aria-label={`Remove filter ${value}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1 text-xs hover:bg-ink hover:text-paper"
            >
              {value} <X className="h-3 w-3" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange(DEFAULT_FILTERS)}
            className="ml-1 text-xs font-semibold underline-offset-4 hover:underline"
          >
            Clear all
          </button>
          <span className="ml-auto font-mono text-[11px] uppercase tracking-wider text-muted">
            {resultCount} {resultCount === 1 ? 'creator' : 'creators'}
          </span>
        </div>
      )}
    </div>
  )
}
