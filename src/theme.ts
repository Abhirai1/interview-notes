import type { Topic } from './types'

export interface CatTheme { id: string; name: string; color: string }

export const PALETTE: CatTheme[] = [
  { id: 'indigo', name: 'Indigo', color: '#5b5bd6' },
  { id: 'sky', name: 'Sky', color: '#0ea5e9' },
  { id: 'teal', name: 'Teal', color: '#0d9488' },
  { id: 'emerald', name: 'Emerald', color: '#16a34a' },
  { id: 'amber', name: 'Amber', color: '#d97706' },
  { id: 'orange', name: 'Orange', color: '#ea580c' },
  { id: 'rose', name: 'Rose', color: '#e11d48' },
  { id: 'fuchsia', name: 'Fuchsia', color: '#c026d3' },
  { id: 'violet', name: 'Violet', color: '#7c3aed' },
  { id: 'slate', name: 'Slate', color: '#64748b' },
]

// Keyword -> palette id, so well-known subjects get a consistent, meaningful colour.
const KEYWORDS: [RegExp, string][] = [
  [/sql|database|db|mongo|redis|data/i, 'sky'],
  [/react|angular|vue|css|html|front|ui|web/i, 'fuchsia'],
  [/java|c#|\.net|python|golang|rust|backend|api|node/i, 'indigo'],
  [/azure|aws|cloud|devops|docker|kubernetes|ci|cd/i, 'teal'],
  [/dsa|algorithm|structure|leetcode|coding|problem/i, 'orange'],
  [/system|design|architecture|lld|hld/i, 'violet'],
  [/hr|behaviou?r|soft|manager|culture/i, 'rose'],
  [/test|qa|quality/i, 'emerald'],
  [/security|auth/i, 'amber'],
]

const byId = (id?: string) => PALETTE.find((p) => p.id === id)

const autoTheme = (name: string): CatTheme => {
  for (const [re, id] of KEYWORDS) if (re.test(name)) return byId(id)!
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export function rootOf(id: string, topics: Topic[]): Topic | undefined {
  let t = topics.find((x) => x.id === id)
  while (t && t.parentId) {
    const p = topics.find((x) => x.id === t!.parentId)
    if (!p) break
    t = p
  }
  return t
}

export function themeFor(id: string | null, topics: Topic[]): CatTheme | null {
  if (!id) return null
  const root = rootOf(id, topics)
  if (!root) return null
  return byId(root.color) ?? autoTheme(root.name)
}
