'use client'

import { Command } from 'cmdk'
import { Compass, FilePlus, FileText, Home, LogIn, Search, ShieldCheck, Trash2, User } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { useCreators } from '@/context/CreatorContext'
import { useWorkspace } from '@/context/WorkspaceContext'

export const OPEN_PALETTE_EVENT = 'snakalp:open-palette'

const itemClass =
  'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink data-[selected=true]:bg-ink data-[selected=true]:text-paper'

const groupClass =
  'px-1 pb-2 text-xs font-medium text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5'

export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const { clearShortlist, shortlist, role } = useWorkspace()
  const { creators } = useCreators()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    function onOpen() {
      setOpen(true)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen)
    }
  }, [])

  const go = useCallback(
    (path: string) => {
      setOpen(false)
      router.push(path)
    },
    [router]
  )

  if (pathname === '/login' || pathname === '/welcome' || pathname === '/account-restricted') return null

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Search SNAKALP"
      overlayClassName="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[18%] z-[71] w-[92vw] max-w-xl -translate-x-1/2 overflow-hidden rounded-3xl border border-ink/10 bg-card shadow-[0_40px_80px_-30px_rgba(20,17,15,0.5)]"
    >
      <div className="flex items-center gap-3 border-b border-ink/10 px-4">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <Command.Input
          placeholder="Search creators, tools, pages..."
          className="h-14 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
        />
        <kbd className="rounded-md border border-ink/15 px-1.5 py-0.5 font-mono text-[11px] text-muted">Esc</kbd>
      </div>

      <Command.List className="max-h-[50vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
          Nothing found. Try a tool name like ComfyUI.
        </Command.Empty>

        <Command.Group heading="Go to" className={groupClass}>
          <Command.Item value="home dashboard" onSelect={() => go('/')} className={itemClass}>
            <Home className="h-4 w-4" aria-hidden /> Home
          </Command.Item>
          <Command.Item value="discover creators browse" onSelect={() => go('/discover')} className={itemClass}>
            <Compass className="h-4 w-4" aria-hidden /> Discover creators
          </Command.Item>
          {role === 'brand' && <>
            <Command.Item value="new brief post create wizard" onSelect={() => go('/briefs/new')} className={itemClass}>
              <FilePlus className="h-4 w-4" aria-hidden /> Start a new brief
            </Command.Item>
            <Command.Item value="briefs my briefs" onSelect={() => go('/briefs')} className={itemClass}>
              <FileText className="h-4 w-4" aria-hidden /> Briefs
            </Command.Item>
          </>}
          {role === 'creator' && <Command.Item value="creator studio profile portfolio" onSelect={() => go('/studio')} className={itemClass}>
            <User className="h-4 w-4" aria-hidden /> Creator Studio
          </Command.Item>}
          {role === 'admin' && <Command.Item value="admin console moderation accounts" onSelect={() => go('/admin')} className={itemClass}>
            <ShieldCheck className="h-4 w-4" aria-hidden /> Admin console
          </Command.Item>}
          <Command.Item value="sign in switch account login" onSelect={() => go('/login')} className={itemClass}>
            <LogIn className="h-4 w-4" aria-hidden /> Sign in or switch account
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Creators" className={groupClass}>
          {creators.map((creator) => (
            <Command.Item
              key={creator.id}
              value={`${creator.handle} ${creator.headline} ${creator.toolsUsed.join(' ')} ${creator.skills.join(' ')}`}
              onSelect={() => go(`/creator/${creator.id}`)}
              className={itemClass}
            >
              <User className="h-4 w-4 shrink-0" aria-hidden />
              <span className="font-medium">{creator.handle}</span>
              <span className="truncate text-xs opacity-70">{creator.headline}</span>
            </Command.Item>
          ))}
        </Command.Group>

        {shortlist.length > 0 && (
          <Command.Group heading="Actions" className={groupClass}>
            <Command.Item
              value="clear saved creators remove saved"
              onSelect={() => {
                clearShortlist()
                setOpen(false)
              }}
              className={itemClass}
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Clear saved creators ({shortlist.length})
            </Command.Item>
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  )
}
