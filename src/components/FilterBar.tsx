import { Search, X } from 'lucide-react'
import { EMPTY_FILTERS, LABELS, type Difficulty, type Filters, type Label } from '../types'

interface Props {
  filters: Filters
  onChange: (f: Filters) => void
  shown: number
  total: number
}

export default function FilterBar({ filters, onChange, shown, total }: Props) {
  const set = (p: Partial<Filters>) => onChange({ ...filters, ...p })
  const toggleLabel = (l: Label) =>
    set({ labels: filters.labels.includes(l) ? filters.labels.filter((x) => x !== l) : [...filters.labels, l] })
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS)

  return (
    <div className="filterbar">
      <div className="search">
        <Search size={15} />
        <input placeholder="Search questions, answers, hints…" value={filters.search} onChange={(e) => set({ search: e.target.value })} />
      </div>
      <div className="chips">
        {LABELS.map((l) => (
          <button key={l.id} className={`chip lbl-${l.id} ${filters.labels.includes(l.id) ? 'on' : ''}`} onClick={() => toggleLabel(l.id)}>{l.name}</button>
        ))}
        <span className="sep" />
        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
          <button key={d} className={`chip diff-${d} ${filters.difficulty === d ? 'on' : ''}`} onClick={() => set({ difficulty: filters.difficulty === d ? 'any' : d })}>{d}</button>
        ))}
        <span className="sep" />
        <button className={`chip tint c-noanswer ${filters.answer === 'unanswered' ? 'on' : ''}`} onClick={() => set({ answer: filters.answer === 'unanswered' ? 'any' : 'unanswered' })}>No answer</button>
        <button className={`chip tint c-answered ${filters.answer === 'answered' ? 'on' : ''}`} onClick={() => set({ answer: filters.answer === 'answered' ? 'any' : 'answered' })}>Answered</button>
        <button className={`chip tint c-hints ${filters.hasHints ? 'on' : ''}`} onClick={() => set({ hasHints: !filters.hasHints })}>Has hints</button>
        <button className={`chip tint c-unvisited ${filters.unvisited ? 'on' : ''}`} onClick={() => set({ unvisited: !filters.unvisited })}>Unvisited</button>
        <button className={`chip tint c-images ${filters.hasImages ? 'on' : ''}`} onClick={() => set({ hasImages: !filters.hasImages })}>Has images</button>
        {dirty && <button className="chip clear" onClick={() => onChange(EMPTY_FILTERS)}><X size={12} /> Clear</button>}
      </div>
      <div className="count">{shown} of {total} questions</div>
    </div>
  )
}
