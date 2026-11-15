import { ArrowUpRight, X } from 'lucide-react'
import { removeLink } from '@/app/studio/actions'
import { hostOf, kindInfo, type CreatorLink } from '@/lib/links'

// A link to work on another platform. Opens in a new tab.
export default function LinkCard({ link, editable = false }: { link: CreatorLink; editable?: boolean }) {
  const info = kindInfo(link.kind)

  return (
    <div className="group relative">
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="relative flex items-center gap-4 overflow-hidden rounded-3xl border border-ink/10 bg-card p-4 pr-5 transition duration-300 hover:-translate-y-1 hover:border-ink hover:shadow-[0_28px_44px_-28px_rgba(20,17,15,0.55)]"
      >
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-mono text-sm font-semibold shadow-[inset_0_-6px_12px_rgba(0,0,0,0.12)] transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-105 ${info?.tile ?? 'bg-ink text-lime'}`}
          aria-hidden
        >
          {info?.mark ?? '..'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl leading-tight">{link.label}</span>
          <span className="mt-0.5 block truncate font-mono text-[11px] uppercase tracking-wider text-muted">
            {info?.label} / {hostOf(link.url)}
          </span>
        </span>
        <ArrowUpRight
          className="h-5 w-5 shrink-0 text-muted transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-vermilion"
          aria-hidden
        />
        <span className="sr-only">Opens in a new tab</span>
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-0 transition duration-700 group-hover:left-full group-hover:opacity-100"
        />
      </a>

      {editable && (
        <form action={removeLink} className="absolute -right-2 -top-2">
          <input type="hidden" name="id" value={link.id} />
          <button
            type="submit"
            aria-label={`Remove ${link.label}`}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/20 bg-paper text-ink opacity-0 shadow transition hover:bg-ink hover:text-paper focus:opacity-100 group-hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </form>
      )}
    </div>
  )
}
