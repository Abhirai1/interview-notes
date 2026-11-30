import { useEffect, useMemo, useRef, useState } from 'react'
import { Folder, FileText, Search } from 'lucide-react'
import type { Question, Topic } from '../types'
import { themeFor } from '../theme'

interface Props {
  topics: Topic[]
  questions: Question[]
  path: (id: string) => string
  onTopic: (id: string) => void
  onQuestion: (q: Question) => void
  onClose: () => void
}

export default function CommandPalette({ topics, questions, path, onTopic, onQuestion, onClose }: Props) {
  const [text, setText] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  const results = useMemo(() => {
    const terms = text.toLowerCase().split(/\s+/).filter(Boolean)
    const hit = (s: string) => terms.every((t) => s.includes(t))
    const ts = topics
      .map((t) => ({ kind: 'topic' as const, t, label: path(t.id) }))
      .filter((r) => !terms.length || hit(r.label.toLowerCase()))
      .slice(0, terms.length ? 5 : 6)
    const qs = terms.length
      ? questions
          .filter((q) => hit((q.question + ' ' + q.answer).toLowerCase()))
          .sort((a, b) => Number(hit(b.question.toLowerCase())) - Number(hit(a.question.toLowerCase())))
          .slice(0, 12)
          .map((q) => ({ kind: 'question' as const, q, label: q.question }))
      : []
    return [...ts, ...qs]
  }, [text, topics, questions, path])

  const pick = (i: number) => {
    const r = results[i]
    if (!r) return
    if (r.kind === 'topic') onTopic(r.t.id)
    else onQuestion(r.q)
    onClose()
  }

  return (
    <div className="overlay top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette">
        <div className="palette-input">
          <Search size={16} />
          <input
            ref={input}
            value={text}
            placeholder="Search topics and questions…"
            onChange={(e) => { setText(e.target.value); setIdx(0) }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((idx + 1) % Math.max(results.length, 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((idx - 1 + results.length) % Math.max(results.length, 1)) }
              else if (e.key === 'Enter') pick(idx)
            }}
          />
        </div>
        <div className="palette-list">
          {results.map((r, i) => {
            const topicId = r.kind === 'topic' ? r.t.id : r.q.topicId
            const color = themeFor(topicId, topics)?.color
            return (
              <button key={r.kind + (r.kind === 'topic' ? r.t.id : r.q.id)} className={`palette-row ${i === idx ? 'on' : ''}`} style={{ '--cat': color } as React.CSSProperties} onMouseEnter={() => setIdx(i)} onClick={() => pick(i)}>
                {r.kind === 'topic' ? <Folder size={15} className="folder-ico" /> : <FileText size={15} className="folder-ico" />}
                <span className="pr-label">{r.label}</span>
                {r.kind === 'question' && <span className="pr-sub">{path(r.q.topicId)}</span>}
              </button>
            )
          })}
          {!results.length && <p className="empty">No matches.</p>}
        </div>
      </div>
    </div>
  )
}
