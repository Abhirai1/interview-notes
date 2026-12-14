import { db, uid } from './db'
import type { Question, Topic } from './types'

const API = 'https://api.github.com'
const FILE = 'interview-notes-sync.json'
const K = { token: 'sync-token', gist: 'sync-gist', tomb: 'sync-tomb', last: 'sync-last' }

export const getSyncConfig = () => ({
  token: localStorage.getItem(K.token) ?? '',
  gistId: localStorage.getItem(K.gist) ?? '',
  last: Number(localStorage.getItem(K.last) ?? 0),
})
export const setSyncConfig = (token: string, gistId: string) => {
  localStorage.setItem(K.token, token.trim())
  localStorage.setItem(K.gist, gistId.trim())
}
export const clearSyncConfig = () => Object.values(K).forEach((k) => localStorage.removeItem(k))
export const syncEnabled = () => !!localStorage.getItem(K.token)

type Tomb = Record<string, number>
const readTomb = (): Tomb => JSON.parse(localStorage.getItem(K.tomb) ?? '{}')
export function recordDeletion(keys: string[]) {
  if (!keys.length) return
  const t = readTomb()
  const now = Date.now()
  keys.forEach((k) => (t[k] = now))
  localStorage.setItem(K.tomb, JSON.stringify(t))
}

export function clearDeletions(keys: string[]) {
  if (!keys.length) return
  const t = readTomb()
  let changed = false
  keys.forEach((k) => { if (k in t) { delete t[k]; changed = true } })
  if (changed) localStorage.setItem(K.tomb, JSON.stringify(t))
}

export const topicKey = (t: Topic) => t.seedKey ?? t.id
export const questionKey = (q: Question) => q.seedKey ?? q.id

interface RTopic extends Topic { key: string; parentKey: string }
interface RQuestion extends Question { key: string; topicKey: string }
interface Payload { version: 1; topics: RTopic[]; questions: RQuestion[]; tomb: Tomb }

async function snapshot(): Promise<Payload> {
  const [topics, questions] = await Promise.all([db.topics.toArray(), db.questions.toArray()])
  const tk = new Map(topics.map((t) => [t.id, topicKey(t)]))
  return {
    version: 1,
    tomb: readTomb(),
    topics: topics.map((t) => ({ ...t, key: topicKey(t), parentKey: t.parentId ? tk.get(t.parentId) ?? '' : '' })),
    // untouched seed questions are rebuilt from the bundled seed, so skip them
    questions: questions
      .filter((q) => !q.seedKey || q.updatedAt > q.createdAt)
      .map((q) => ({ ...q, key: questionKey(q), topicKey: tk.get(q.topicId) ?? '' })),
  }
}

async function gh(path: string, token: string, init?: RequestInit) {
  const r = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', ...(init?.headers ?? {}) },
  })
  if (!r.ok) throw new Error(r.status === 401 ? 'Invalid token' : r.status === 404 ? 'Gist not found (check ID/token scope)' : `GitHub error ${r.status}`)
  return r
}

async function pull(token: string, gistId: string): Promise<Payload | null> {
  const g = await (await gh(`/gists/${gistId}`, token)).json()
  const f = g.files?.[FILE]
  if (!f) return null
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
  return text ? (JSON.parse(text) as Payload) : null
}

async function applyRemote(remote: Payload) {
  const tomb = readTomb()
  for (const [k, v] of Object.entries(remote.tomb ?? {})) tomb[k] = Math.max(tomb[k] ?? 0, v)
  localStorage.setItem(K.tomb, JSON.stringify(tomb))

  const topics = await db.topics.toArray()
  const idByKey = new Map(topics.map((t) => [topicKey(t), t.id]))
  const pending = remote.topics.filter((t) => !idByKey.has(t.key) && !tomb[t.key])
  for (let guard = 0; pending.length && guard < 20; guard++) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const t = pending[i]
      if (t.parentKey && !idByKey.has(t.parentKey)) continue
      const id = t.seedKey ? uid() : t.id
      await db.topics.add({ id, name: t.name, parentId: t.parentKey ? idByKey.get(t.parentKey)! : '', order: t.order, seedKey: t.seedKey, color: t.color, arranged: t.arranged })
      idByKey.set(t.key, id)
      pending.splice(i, 1)
    }
  }

  // folders that exist on both sides: the more recent arrangement wins
  const byId = new Map((await db.topics.toArray()).map((t) => [t.id, t]))
  const wouldCycle = (id: string, parentId: string) => {
    for (let p = parentId; p; p = byId.get(p)?.parentId ?? '') if (p === id) return true
    return false
  }
  for (const rt of [...remote.topics].sort((a, b) => (a.arranged ?? 0) - (b.arranged ?? 0))) {
    const id = idByKey.get(rt.key)
    const cur = id ? byId.get(id) : undefined
    if (!cur || !rt.arranged || rt.arranged <= (cur.arranged ?? 0)) continue
    const parentId = rt.parentKey ? idByKey.get(rt.parentKey) : ''
    if (parentId === undefined || wouldCycle(cur.id, parentId)) continue
    const next = { parentId, order: rt.order, arranged: rt.arranged }
    await db.topics.update(cur.id, next)
    byId.set(cur.id, { ...cur, ...next })
  }

  const local = new Map((await db.questions.toArray()).map((q) => [questionKey(q), q]))
  for (const rq of remote.questions) {
    if ((tomb[rq.key] ?? 0) >= rq.updatedAt) continue
    const topicId = idByKey.get(rq.topicKey)
    if (!topicId) continue
    const { key: _k, topicKey: _t, ...rest } = rq
    const cur = local.get(rq.key)
    if (!cur) await db.questions.add({ ...rest, id: rq.seedKey ? uid() : rq.id, topicId })
    else if (rq.updatedAt > cur.updatedAt) await db.questions.update(cur.id, { ...rest, id: cur.id, topicId: cur.topicId })
  }

  // apply deletions made on other devices
  const doomed = [...local.values()].filter((q) => (tomb[questionKey(q)] ?? 0) >= q.updatedAt)
  if (doomed.length) await db.questions.bulkDelete(doomed.map((q) => q.id))
  const allTopics = await db.topics.toArray()
  const hasChildren = new Set(allTopics.map((t) => t.parentId))
  const deadTopics = allTopics.filter((t) => tomb[topicKey(t)])
  for (const t of deadTopics) {
    // keep a tombstoned folder alive while it still holds questions or sub-folders,
    // otherwise re-seeded children would be orphaned and disappear from the sidebar
    if (hasChildren.has(t.id)) continue
    if (!(await db.questions.where('topicId').equals(t.id).count())) await db.topics.delete(t.id)
  }
  // a folder that survived is no longer deleted anywhere, so retire its marker
  // instead of pulling it back from the gist on every sync
  const survivors = (await db.topics.toArray()).map(topicKey).filter((k) => k in tomb)
  clearDeletions(survivors)
}

export async function syncNow() {
  const { token, gistId } = getSyncConfig()
  if (!token) throw new Error('Sync is not set up')
  let id = gistId
  if (id) {
    const remote = await pull(token, id)
    if (remote) await applyRemote(remote)
  }
  const body = JSON.stringify({ files: { [FILE]: { content: JSON.stringify(await snapshot()) } } })
  if (id) await gh(`/gists/${id}`, token, { method: 'PATCH', body })
  else {
    const g = await (
      await gh('/gists', token, { method: 'POST', body: JSON.stringify({ description: 'Interview notes sync', public: false, files: JSON.parse(body).files }) })
    ).json()
    id = g.id as string
    localStorage.setItem(K.gist, id)
  }
  localStorage.setItem(K.last, String(Date.now()))
  return id
}
