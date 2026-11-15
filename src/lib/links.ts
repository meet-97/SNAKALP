// Work platforms a creator may link to. Messaging and social apps are left out on purpose:
// they would let brands and creators move conversations (and fees) off SNAKALP.
export type LinkKind =
  | 'youtube'
  | 'vimeo'
  | 'behance'
  | 'artstation'
  | 'dribbble'
  | 'civitai'
  | 'github'
  | 'huggingface'

export const LINK_KINDS: {
  kind: LinkKind
  label: string
  mark: string
  hosts: string[]
  tile: string
}[] = [
  { kind: 'youtube', label: 'YouTube', mark: 'YT', hosts: ['youtube.com', 'youtu.be'], tile: 'bg-[#ff0033] text-white' },
  { kind: 'vimeo', label: 'Vimeo', mark: 'Vi', hosts: ['vimeo.com'], tile: 'bg-[#1ab7ea] text-ink' },
  { kind: 'behance', label: 'Behance', mark: 'Be', hosts: ['behance.net'], tile: 'bg-[#1769ff] text-white' },
  { kind: 'artstation', label: 'ArtStation', mark: 'As', hosts: ['artstation.com'], tile: 'bg-[#13aff0] text-ink' },
  { kind: 'dribbble', label: 'Dribbble', mark: 'Dr', hosts: ['dribbble.com'], tile: 'bg-[#ea4c89] text-white' },
  { kind: 'civitai', label: 'Civitai', mark: 'Cv', hosts: ['civitai.com'], tile: 'bg-[#1971c2] text-white' },
  { kind: 'github', label: 'GitHub', mark: 'GH', hosts: ['github.com'], tile: 'bg-ink text-lime' },
  { kind: 'huggingface', label: 'Hugging Face', mark: 'HF', hosts: ['huggingface.co'], tile: 'bg-[#ffd21e] text-ink' },
]

export const MAX_LINKS = 6

export type CreatorLink = { id: string; kind: LinkKind; label: string; url: string }

export function kindInfo(kind: string) {
  return LINK_KINDS.find((item) => item.kind === kind)
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const EMAIL = /\S+@\S+\.\S+/
const PHONE = /\+?\d[\d\s().-]{8,}\d/
const CONTACT_WORDS = /(whatsapp|telegram|instagram|linkedin|facebook|dm me|call me|text me|email me)/i
const URL_LIKE = /(https?:\/\/|www\.)/i

// Used for headline and bio: keep contact details off public profiles
export function findContactDetails(text: string): string | null {
  if (EMAIL.test(text)) return 'Please remove email addresses. Brands reach you through SNAKALP.'
  if (PHONE.test(text)) return 'Please remove phone numbers. Brands reach you through SNAKALP.'
  if (URL_LIKE.test(text)) return 'Please remove web links here. Add them in the Links section instead.'
  if (CONTACT_WORDS.test(text)) return 'Please do not ask people to contact you outside SNAKALP.'
  return null
}

export function validateLink(
  kind: string,
  label: string,
  rawUrl: string
): { ok: true; url: string; label: string } | { ok: false; error: string } {
  const info = kindInfo(kind)
  if (!info) return { ok: false, error: 'Choose a platform from the list.' }

  const cleanLabel = label.trim()
  if (cleanLabel.length < 1 || cleanLabel.length > 40) return { ok: false, error: 'Give the link a short title (up to 40 characters).' }
  if (EMAIL.test(cleanLabel) || PHONE.test(cleanLabel)) return { ok: false, error: 'The title cannot contain contact details.' }

  let url: URL
  try {
    url = new URL(rawUrl.trim())
  } catch {
    return { ok: false, error: 'That does not look like a web address.' }
  }
  if (url.protocol !== 'https:') return { ok: false, error: 'Links must start with https://' }
  if (url.username || url.password) return { ok: false, error: 'Links cannot contain a username or password.' }

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const allowed = info.hosts.some((h) => host === h || host.endsWith(`.${h}`))
  if (!allowed) return { ok: false, error: `That link must be on ${info.hosts.join(' or ')}.` }
  if (url.toString().length > 300) return { ok: false, error: 'That link is too long.' }

  return { ok: true, url: url.toString(), label: cleanLabel }
}
