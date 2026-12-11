import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Upload, Moon, Sun, Plus, Database, Search, GraduationCap, PanelLeftClose, PanelLeftOpen, Cloud } from 'lucide-react'
import SyncDialog from './components/SyncDialog'
import ConfirmHost from './components/ConfirmHost'
import { syncEnabled, syncNow } from './sync'
import CommandPalette from './components/CommandPalette'
import Review from './components/Review'
import { isDue } from './srs'
import { addQuestion, db, exportAll, importAll, loadSeed } from './db'
import { EMPTY_FILTERS, type Filters, type Question, type SeedTopic } from './types'
import Sidebar from './components/Sidebar'
import FilterBar from './components/FilterBar'
import QuestionCard from './components/QuestionCard'
import { themeFor } from './theme'
import { autoLabelDifficulty } from './difficulty'
import { isVisited, keepVisible } from './visited'

const loadAllSeeds = async () => {
  const [a, b] = await Promise.all([import('./data/seed.json'), import('./data/seed-docs.json')])
  await loadSeed([...(a.default as SeedTopic[]), ...(b.default as SeedTopic[])], 'seed')
  await autoLabelDifficulty()
}

function matches(q: Question, f: Filters) {
  if (f.labels.length && !f.labels.some((l) => q.labels.includes(l))) return false
  if (f.difficulty !== 'any' && q.difficulty !== f.difficulty) return false
  if (f.answer === 'answered' && !q.answer.trim()) return false
  if (f.answer === 'unanswered' && q.answer.trim()) return false
  if (f.hasHints && !q.hints.length) return false
  if (f.hasImages && !q.imageIds.length) return false
  if (f.unvisited && isVisited(q) && !keepVisible.has(q.id)) return false
  if (f.search) {
    const s = f.search.toLowerCase()
    if (!(q.question + ' ' + q.answer + ' ' + q.hints.join(' ')).toLowerCase().includes(s)) return false
  }
  return true
}

export default function App() {
  const topics = useLiveQuery(() => db.topics.toArray(), []) ?? []
  const questions = useLiveQuery(() => db.questions.toArray(), []) ?? []
  const [selected, setSelected] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const file = useRef<HTMLInputElement>(null)
  const [palette, setPalette] = useState(false)
  const [review, setReview] = useState(false)
  const isMobile = () => window.matchMedia('(max-width: 768px)').matches
  const [navOpen, setNavOpen] = useState(() => (isMobile() ? false : localStorage.getItem('nav') !== 'closed'))
  const toggleNav = () => setNavOpen((o) => { if (!isMobile()) localStorage.setItem('nav', o ? 'closed' : 'open'); return !o })
  const updateFilters = (f: Filters) => { keepVisible.clear(); setFilters(f) }
  const pickTopic = (id: string | null) => { keepVisible.clear(); setSelected(id); if (isMobile()) setNavOpen(false) }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const [syncOpen, setSyncOpen] = useState(false)
  useEffect(() => {
    const auto = () => { if (syncEnabled()) syncNow().catch(() => {}) }
    loadAllSeeds().then(auto)
    const vis = () => { if (document.visibilityState === 'visible') auto() }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    questions.forEach((q) => m.set(q.topicId, (m.get(q.topicId) ?? 0) + 1))
    return m
  }, [questions])

  const mastered = useMemo(() => {
    const m = new Map<string, number>()
    questions.forEach((q) => q.labels.includes('done') && m.set(q.topicId, (m.get(q.topicId) ?? 0) + 1))
    return m
  }, [questions])

  const scope = useMemo(() => {
    if (!selected) return null
    const ids = new Set<string>([selected])
    let grew = true
    while (grew) {
      grew = false
      topics.forEach((t) => { if (!ids.has(t.id) && ids.has(t.parentId)) { ids.add(t.id); grew = true } })
    }
    return ids
  }, [selected, topics])

  const path = (id: string): string => {
    const t = topics.find((x) => x.id === id)
    return t ? (t.parentId ? path(t.parentId) + ' › ' : '') + t.name : ''
  }

  const inScope = questions.filter((q) => !scope || scope.has(q.topicId))
  const shown = inScope.filter((q) => matches(q, filters)).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)

  const masteredInScope = inScope.filter((q) => q.labels.includes('done')).length
  const unvisitedInScope = inScope.filter((q) => !isVisited(q)).length
  const dueQueue = useMemo(
    () => inScope.filter((q) => isDue(q) && !q.labels.includes('done')).sort((a, b) => (a.due ?? 0) - (b.due ?? 0)),
    [inScope, review] // eslint-disable-line react-hooks/exhaustive-deps
  )

  const openQuestion = (q: Question) => {
    setSelected(q.topicId)
    updateFilters(EMPTY_FILTERS)
    setTimeout(() => {
      const el = document.getElementById(`q-${q.id}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.classList.add('flash')
      setTimeout(() => el?.classList.remove('flash'), 1800)
    }, 80)
  }

  const doExport = async () => {
    const blob = new Blob([await exportAll()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `interview-notes-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className={`app${navOpen ? '' : ' nav-closed'}`}>
      <Sidebar topics={topics} counts={counts} mastered={mastered} selected={selected} onSelect={pickTopic} />
      <div className="nav-backdrop" onClick={() => setNavOpen(false)} />
      {palette && <CommandPalette topics={topics} questions={questions} path={path} onTopic={setSelected} onQuestion={openQuestion} onClose={() => setPalette(false)} />}
      <ConfirmHost />
      {syncOpen && <SyncDialog onClose={() => setSyncOpen(false)} />}
      {review && <Review queue={dueQueue} title={selected ? path(selected) : 'All questions'} color={themeFor(selected, topics)?.color ?? 'var(--accent)'} onClose={() => setReview(false)} />}
      <main className="main" style={{ '--cat': (themeFor(selected, topics)?.color ?? 'var(--accent)') } as React.CSSProperties}>
        <div className="topbar">
          <button className="btn ghost nav-toggle" title="Toggle sidebar" onClick={toggleNav}>{navOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}</button>
          <h1>{selected ? path(selected) : 'All questions'}</h1>
          <div className="top-actions">
            <button className="btn ghost" title="Cross-device sync" onClick={() => setSyncOpen(true)}><Cloud size={14} /></button>
            <button className="btn ghost" title="Search (Ctrl+K)" onClick={() => setPalette(true)}><Search size={14} /> <kbd>Ctrl K</kbd></button>
            <button className="btn primary review-btn" disabled={!dueQueue.length} title="Spaced-repetition review" onClick={() => setReview(true)}><GraduationCap size={14} /> Review {dueQueue.length > 0 && <span className="due-pill">{dueQueue.length}</span>}</button>
            {selected && <button className="btn primary" onClick={() => addQuestion(selected)}><Plus size={14} /> Question</button>}
            <button className="btn ghost" title="Load bundled seed questions (never overwrites edits)" onClick={loadAllSeeds}><Database size={14} /></button>
            <button className="btn ghost" title="Export backup" onClick={doExport}><Download size={14} /></button>
            <button className="btn ghost" title="Import backup" onClick={() => file.current?.click()}><Upload size={14} /></button>
            <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f && confirm('Importing replaces current data. Continue?')) await importAll(await f.text())
              e.target.value = ''
            }} />
            <button className="btn ghost" onClick={() => setDark(!dark)}>{dark ? <Sun size={14} /> : <Moon size={14} />}</button>
          </div>
        </div>
        {inScope.length > 0 && (
          <div className="progress-strip" title={`${masteredInScope} of ${inScope.length} mastered`}>
            <div className="progress-track"><i style={{ width: `${(masteredInScope / inScope.length) * 100}%` }} /></div>
            <span>{masteredInScope}/{inScope.length} mastered · {dueQueue.length} due · {unvisitedInScope} unvisited</span>
          </div>
        )}
        <FilterBar filters={filters} onChange={updateFilters} shown={shown.length} total={inScope.length} />
        <div className="list">
          {shown.map((q) => <div id={`q-${q.id}`} key={q.id}><QuestionCard q={q} color={themeFor(q.topicId, topics)?.color} crumb={selected === q.topicId ? undefined : path(q.topicId)} /></div>)}
          {shown.length === 0 && <p className="empty">No questions match. {selected ? 'Use “+ Question” to add one.' : 'Add a topic in the sidebar to begin.'}</p>}
        </div>
      </main>
    </div>
  )
}
