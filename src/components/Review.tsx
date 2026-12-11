import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, Lightbulb } from 'lucide-react'
import { patchQuestion } from '../db'
import { grade, nextLabel, type Rating } from '../srs'
import type { Question } from '../types'

const RATINGS: { id: Rating; name: string }[] = [
  { id: 'again', name: 'Again' },
  { id: 'hard', name: 'Hard' },
  { id: 'good', name: 'Good' },
  { id: 'easy', name: 'Easy' },
]

export default function Review({ queue, title, color, onClose }: { queue: Question[]; title: string; color: string; onClose: () => void }) {
  // Snapshot so the session isn't reshuffled as rated cards leave the "due" set.
  const [cards] = useState(queue)
  const [i, setI] = useState(0)
  const [reveal, setReveal] = useState(false)
  const [hints, setHints] = useState(0)
  const [tally, setTally] = useState<Record<Rating, number>>({ again: 0, hard: 0, good: 0, easy: 0 })
  const q = cards[i]
  const done = i >= cards.length

  const rate = async (r: Rating) => {
    if (!q) return
    await patchQuestion(q.id, { ...grade(q, r), visited: true })
    setTally((t) => ({ ...t, [r]: t[r] + 1 }))
    setI(i + 1)
    setReveal(false)
    setHints(0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (done) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setReveal(true) }
      else if (reveal && '1234'.includes(e.key) && e.key) rate(RATINGS['1234'.indexOf(e.key)].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="review" style={{ '--cat': color } as React.CSSProperties}>
        <div className="review-head">
          <strong>Review · {title}</strong>
          <span className="muted">{Math.min(i + 1, cards.length)} / {cards.length}</span>
          <button className="icon-btn" onClick={onClose} title="Close (Esc)"><X size={16} /></button>
        </div>
        <div className="review-bar"><i style={{ width: `${(i / Math.max(cards.length, 1)) * 100}%` }} /></div>
        {done ? (
          <div className="review-done">
            <h2>{cards.length ? 'Session complete 🎉' : 'Nothing due 🎉'}</h2>
            {cards.length > 0 && <p>{tally.easy} easy · {tally.good} good · {tally.hard} hard · {tally.again} again</p>}
            <button className="btn primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <div className="review-body">
            <h2>{q.question}</h2>
            {q.hints.slice(0, hints).map((h, k) => <div className="hint" key={k}><Lightbulb size={13} /> {h}</div>)}
            {!reveal && hints < q.hints.length && (
              <button className="btn ghost small" onClick={() => setHints(hints + 1)}><Lightbulb size={13} /> Hint {hints + 1}/{q.hints.length}</button>
            )}
            {reveal ? (
              <div className="answer"><ReactMarkdown remarkPlugins={[remarkGfm]}>{q.answer}</ReactMarkdown></div>
            ) : (
              <button className="btn primary" onClick={() => setReveal(true)}>Show answer (Space)</button>
            )}
          </div>
        )}
        {!done && reveal && (
          <div className="review-rate">
            {RATINGS.map((r, k) => (
              <button key={r.id} className={`btn rate-${r.id}`} onClick={() => rate(r.id)}>
                {r.name} <small>{nextLabel(q, r.id)} · {k + 1}</small>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
