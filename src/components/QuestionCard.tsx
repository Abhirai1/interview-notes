import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Star, Pencil, Trash2, Lightbulb, ChevronDown, Plus, Check } from 'lucide-react'
import { addImages, deleteQuestion, patchQuestion } from '../db'
import { LABELS, type Difficulty, type Label, type Question } from '../types'
import Attachments from './Attachments'

export default function QuestionCard({ q, crumb, color }: { q: Question; crumb?: string; color?: string }) {
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [shownHints, setShownHints] = useState(0)
  const [draft, setDraft] = useState({ question: q.question, answer: q.answer, hints: q.hints })
  const revisit = q.labels.includes('revisit')

  const toggleLabel = (l: Label) =>
    patchQuestion(q.id, { labels: q.labels.includes(l) ? q.labels.filter((x) => x !== l) : [...q.labels, l] })

  const save = async () => {
    await patchQuestion(q.id, { question: draft.question.trim() || 'Untitled', answer: draft.answer, hints: draft.hints.filter((h) => h.trim()) })
    setEdit(false)
  }

  const onPaste = (e: React.ClipboardEvent) => {
    const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'))
    if (files.length) { e.preventDefault(); addImages(q, files) }
  }
  const onDrop = (e: React.DragEvent) => {
    const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
    if (files.length) { e.preventDefault(); addImages(q, files) }
  }

  return (
    <article className={`card ${revisit ? 'is-revisit' : ''}`} style={color ? ({ '--cat': color } as React.CSSProperties) : undefined} onPaste={onPaste} onDrop={onDrop} onDragOver={(e) => e.preventDefault()}>
      <header className="card-head">
        <button className="card-title" onClick={() => setOpen(!open)}>
          <ChevronDown size={16} className={open ? '' : 'rot-neg'} />
          <span>{q.question}</span>
        </button>
        <div className="card-tools">
          <button className={`icon-btn ${revisit ? 'starred' : ''}`} title="Mark for revisit" onClick={() => toggleLabel('revisit')}>
            <Star size={16} fill={revisit ? 'currentColor' : 'none'} />
          </button>
          <button className="icon-btn" title="Edit" onClick={() => { setDraft({ question: q.question, answer: q.answer, hints: q.hints }); setEdit(true); setOpen(true) }}><Pencil size={15} /></button>
          <button className="icon-btn" title="Delete" onClick={() => confirm('Delete this question?') && deleteQuestion(q.id)}><Trash2 size={15} /></button>
        </div>
      </header>

      <div className="card-meta">
        {crumb && <span className="crumb"><i className="dot" />{crumb}</span>}
        {q.difficulty && <span className={`tag diff-${q.difficulty}`}>{q.difficulty}</span>}
        {q.labels.filter((l) => l !== 'revisit').map((l) => <span key={l} className={`tag lbl-${l}`}>{LABELS.find((x) => x.id === l)?.name}</span>)}
        {!q.answer.trim() && <span className="tag muted-tag">no answer</span>}
        {q.hints.length > 0 && <span className="tag muted-tag"><Lightbulb size={11} /> {q.hints.length}</span>}
        {q.imageIds.length > 0 && <span className="tag muted-tag">{q.imageIds.length} img</span>}
      </div>

      {open && (
        <div className="card-body">
          {edit ? (
            <div className="editor">
              <label>Question</label>
              <textarea rows={2} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
              <label>Answer (markdown)</label>
              <textarea rows={10} value={draft.answer} placeholder="Write your answer… supports markdown & code blocks" onChange={(e) => setDraft({ ...draft, answer: e.target.value })} />
              <label>Hints</label>
              {draft.hints.map((h, i) => (
                <div className="hint-row" key={i}>
                  <input value={h} onChange={(e) => setDraft({ ...draft, hints: draft.hints.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <button className="icon-btn tiny" onClick={() => setDraft({ ...draft, hints: draft.hints.filter((_, j) => j !== i) })}><Trash2 size={13} /></button>
                </div>
              ))}
              <button className="btn ghost small" onClick={() => setDraft({ ...draft, hints: [...draft.hints, ''] })}><Plus size={13} /> Add hint</button>
              <div className="edit-meta">
                <label>Difficulty</label>
                <select value={q.difficulty ?? ''} onChange={(e) => patchQuestion(q.id, { difficulty: (e.target.value || null) as Difficulty | null })}>
                  <option value="">—</option><option value="easy">easy</option><option value="medium">medium</option><option value="hard">hard</option>
                </select>
              </div>
              <Attachments q={q} />
              <div className="edit-actions">
                <button className="btn primary" onClick={save}><Check size={14} /> Save</button>
                <button className="btn ghost" onClick={() => setEdit(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              {q.hints.length > 0 && (
                <div className="hints">
                  {q.hints.slice(0, shownHints).map((h, i) => <div className="hint" key={i}><Lightbulb size={13} /> {h}</div>)}
                  {shownHints < q.hints.length && (
                    <button className="btn ghost small" onClick={() => setShownHints(shownHints + 1)}><Lightbulb size={13} /> Show hint {shownHints + 1}/{q.hints.length}</button>
                  )}
                </div>
              )}
              <div className="answer">
                {q.answer.trim() ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.answer}</ReactMarkdown> : <p className="muted">No answer yet — click edit to add one.</p>}
              </div>
              <Attachments q={q} />
              <div className="label-row">
                {LABELS.map((l) => (
                  <button key={l.id} className={`chip lbl-${l.id} ${q.labels.includes(l.id) ? 'on' : ''}`} onClick={() => toggleLabel(l.id)}>{l.name}</button>
                ))}
                {q.source && <span className="source">Source: {q.source}</span>}
              </div>
            </>
          )}
        </div>
      )}
    </article>
  )
}
