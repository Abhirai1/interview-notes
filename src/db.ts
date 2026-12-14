import Dexie, { type Table } from 'dexie'
import type { ImageRec, Question, SeedTopic, Topic } from './types'

class NotesDB extends Dexie {
  topics!: Table<Topic, string>
  questions!: Table<Question, string>
  images!: Table<ImageRec, string>
  constructor() {
    super('interview-notes')
    this.version(1).stores({
      topics: 'id, parentId, seedKey',
      questions: 'id, topicId, seedKey, updatedAt',
      images: 'id, questionId',
    })
  }
}
export const db = new NotesDB()
import { clearDeletions, questionKey, recordDeletion, topicKey } from './sync'

export const uid = () => crypto.randomUUID()

export async function addTopic(name: string, parentId: string) {
  const siblings = await db.topics.where('parentId').equals(parentId).count()
  const t: Topic = { id: uid(), name, parentId, order: siblings }
  await db.topics.add(t)
  return t
}

/** Move a folder under `parentId` ('' = top level), placed before `beforeId` (null = last). */
export async function moveTopic(id: string, parentId: string, beforeId: string | null) {
  const all = await db.topics.toArray()
  const byId = new Map(all.map((t) => [t.id, t]))
  const t = byId.get(id)
  if (!t) return
  for (let p = parentId; p; p = byId.get(p)?.parentId ?? '') if (p === id) return // would nest a folder inside itself
  const siblings = (pid: string) =>
    all.filter((x) => x.parentId === pid && x.id !== id).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  const target = siblings(parentId)
  const at = beforeId ? target.findIndex((s) => s.id === beforeId) : -1
  target.splice(at < 0 ? target.length : at, 0, t)
  const now = Date.now()
  const writes: Promise<unknown>[] = []
  target.forEach((s, i) => {
    if (s.id === id || s.order !== i) writes.push(db.topics.update(s.id, { parentId, order: i, arranged: now }))
  })
  if (t.parentId !== parentId) {
    siblings(t.parentId).forEach((s, i) => {
      if (s.order !== i) writes.push(db.topics.update(s.id, { order: i, arranged: now }))
    })
  }
  await Promise.all(writes)
}

export async function deleteTopic(id: string) {
  const all = await db.topics.toArray()
  const ids = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const t of all) {
      if (t.parentId && ids.has(t.parentId) && !ids.has(t.id)) {
        ids.add(t.id)
        grew = true
      }
    }
  }
  const qs = await db.questions.where('topicId').anyOf([...ids]).toArray()
  recordDeletion([...qs.map(questionKey), ...all.filter((t) => ids.has(t.id)).map(topicKey)])
  await db.transaction('rw', db.topics, db.questions, db.images, async () => {
    await db.images.where('questionId').anyOf(qs.map((q) => q.id)).delete()
    await db.questions.bulkDelete(qs.map((q) => q.id))
    await db.topics.bulkDelete([...ids])
  })
}

export async function addQuestion(topicId: string, question = 'New question') {
  const count = await db.questions.where('topicId').equals(topicId).count()
  const now = Date.now()
  const q: Question = {
    id: uid(), topicId, question, answer: '', hints: [], labels: [],
    difficulty: null, imageIds: [], order: count, createdAt: now, updatedAt: now,
  }
  await db.questions.add(q)
  return q
}

export const patchQuestion = (id: string, patch: Partial<Question>) =>
  db.questions.update(id, { ...patch, updatedAt: Date.now() })

export async function deleteQuestion(id: string) {
  const q = await db.questions.get(id)
  if (q) recordDeletion([questionKey(q)])
  await db.transaction('rw', db.questions, db.images, async () => {
    await db.images.where('questionId').equals(id).delete()
    await db.questions.delete(id)
  })
}

export async function addImages(q: Question, files: File[]) {
  const recs: ImageRec[] = files
    .filter((f) => f.type.startsWith('image/'))
    .map((f) => ({ id: uid(), questionId: q.id, name: f.name || 'pasted.png', type: f.type, blob: f }))
  if (!recs.length) return
  await db.images.bulkAdd(recs)
  await patchQuestion(q.id, { imageIds: [...q.imageIds, ...recs.map((r) => r.id)] })
}

export async function removeImage(q: Question, imageId: string) {
  await db.images.delete(imageId)
  await patchQuestion(q.id, { imageIds: q.imageIds.filter((i) => i !== imageId) })
}

/* ---------- Bundled reference diagrams (public/diagrams/<file>, shipped with the build) ---------- */
export const addDiagram = (q: Question, file: string) =>
  patchQuestion(q.id, { diagrams: [...(q.diagrams ?? []), file] })

export const removeDiagram = (q: Question, file: string) =>
  patchQuestion(q.id, { diagrams: (q.diagrams ?? []).filter((f) => f !== file) })

/* ---------- Seed ---------- */
// djb2 over UTF-16 code units; scripts/add-bank-answers.cjs must compute the same value
export const answerHash = (s: string) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

export async function loadSeed(seed: SeedTopic[], source = 'seed') {
  let added = 0
  let backfilled = 0
  const liveTopics = new Set<string>()
  const liveQuestions = new Set<string>()
  const walk = async (nodes: SeedTopic[], parentId: string, path: string) => {
    for (const n of nodes) {
      const key = `${path}/${n.name}`
      liveTopics.add(key)
      let topic = await db.topics.where('seedKey').equals(key).first()
      if (!topic) {
        topic = { id: uid(), name: n.name, parentId, order: await db.topics.where('parentId').equals(parentId).count(), seedKey: key }
        await db.topics.add(topic)
      }
      // the bundled seed is the source of truth for folders: drop any stale deletion
      // marker so a re-seeded folder is not removed again by the next sync
      clearDeletions([key])
      // re-attach a folder that was orphaned when its parent was deleted,
      // but never undo a placement the user chose
      if (topic.parentId !== parentId && !topic.arranged) {
        await db.topics.update(topic.id, { parentId })
        topic = { ...topic, parentId }
      }
      const current = await db.questions.where('topicId').equals(topic.id).toArray()
      const existing = new Set(current.map((q) => q.seedKey))
      const bySeedKey = new Map(current.map((q) => [q.seedKey, q]))
      const now = Date.now()
      let order = await db.questions.where('topicId').equals(topic.id).count()
      const fresh: Question[] = []
      for (const sq of n.questions ?? []) {
        const sk = `${key}::${sq.q.slice(0, 120)}`
        liveQuestions.add(sk)
        if (existing.has(sk)) {
          // Seeded question already present: fill in a newly bundled answer only when
          // the stored one is still blank, so user-written answers are never overwritten.
          const prev = bySeedKey.get(sk)
          if (prev && sq.a?.trim() && (!prev.answer.trim() || (sq.ph && answerHash(prev.answer) === sq.ph))) {
            await db.questions.update(prev.id, { answer: sq.a, updatedAt: Date.now() })
            backfilled++
          }
          continue
        }
        existing.add(sk)
        fresh.push({
          id: uid(), topicId: topic.id, question: sq.q, answer: sq.a ?? '', hints: sq.hints ?? [],
          labels: [], difficulty: sq.difficulty ?? null, imageIds: [], diagrams: sq.diagrams ?? [], source: sq.source ?? source,
          seedKey: sk, order: order++, createdAt: now, updatedAt: now,
        })
      }
      if (fresh.length) await db.questions.bulkAdd(fresh)
      added += fresh.length
      if (n.children) await walk(n.children, topic.id, key)
    }
  }
  await walk(seed, '', '')
  await pruneStaleSeed(liveTopics, liveQuestions)
  return added + backfilled
}

// When the bundled folder layout changes, questions and folders from the old layout stay in
// IndexedDB (and the gist). Remove the ones that are no longer bundled, unless the user
// labelled/reviewed them. Deletions are recorded so other devices and the gist drop them too.
async function pruneStaleSeed(liveTopics: Set<string>, liveQuestions: Set<string>) {
  const stale = (await db.questions.toArray()).filter(
    (q) => q.seedKey && !liveQuestions.has(q.seedKey) && !q.labels.length && !q.reps,
  )
  if (stale.length) {
    recordDeletion(stale.map(questionKey))
    await db.transaction('rw', db.questions, db.images, async () => {
      await db.images.where('questionId').anyOf(stale.map((q) => q.id)).delete()
      await db.questions.bulkDelete(stale.map((q) => q.id))
    })
  }
  // drop stale folders bottom-up, but only once they hold nothing else
  for (let changed = true; changed; ) {
    changed = false
    const topics = await db.topics.toArray()
    const parents = new Set(topics.map((t) => t.parentId))
    for (const t of topics) {
      if (!t.seedKey || liveTopics.has(t.seedKey) || parents.has(t.id)) continue
      if (await db.questions.where('topicId').equals(t.id).count()) continue
      recordDeletion([topicKey(t)])
      await db.topics.delete(t.id)
      changed = true
    }
  }
}

/* ---------- Backup ---------- */
const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.readAsDataURL(b)
  })

export async function exportAll() {
  const [topics, questions, images] = await Promise.all([db.topics.toArray(), db.questions.toArray(), db.images.toArray()])
  const imgs = await Promise.all(images.map(async (i) => ({ id: i.id, questionId: i.questionId, name: i.name, type: i.type, data: await blobToDataUrl(i.blob) })))
  return JSON.stringify({ version: 1, topics, questions, images: imgs })
}

export async function importAll(json: string) {
  const d = JSON.parse(json)
  const images: ImageRec[] = await Promise.all(
    (d.images ?? []).map(async (i: { id: string; questionId: string; name: string; type: string; data: string }) => ({
      id: i.id, questionId: i.questionId, name: i.name, type: i.type, blob: await (await fetch(i.data)).blob(),
    })),
  )
  await db.transaction('rw', db.topics, db.questions, db.images, async () => {
    await Promise.all([db.topics.clear(), db.questions.clear(), db.images.clear()])
    await db.topics.bulkAdd(d.topics)
    await db.questions.bulkAdd(d.questions)
    await db.images.bulkAdd(images)
  })
}

