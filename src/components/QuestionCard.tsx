import { useState } from 'react'
import { createPortal } from 'react-dom'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Star, Pencil, Trash2, Lightbulb, ChevronDown, Plus, Check, Eye, EyeOff } from 'lucide-react'
import { addDiagram, addImages, deleteQuestion, patchQuestion, removeDiagram } from '../db'
import { ImageOff } from 'lucide-react'
import { askConfirm } from './ConfirmHost'
import { LABELS, type Difficulty, type Label, type Question } from '../types'
import Attachments from './Attachments'
import { isVisited, keepVisible } from '../visited'

const HL = [
  { id: 'y', name: 'Key term', color: '#facc15' },
  { id: 'g', name: 'Definition', color: '#4ade80' },
  { id: 'b', name: 'Example', color: '#60a5fa' },
  { id: 'r', name: 'Warning', color: '#f87171' },
  { id: 'p', name: 'Remember', color: '#c084fc' },
]

export default function QuestionCard({ q, crumb, color }: { q: Question; crumb?: string; color?: string }) {
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [shownHints, setShownHints] = useState(0)
  const [draft, setDraft] = useState({ question: q.question, answer: q.answer, hints: q.hints })
  const revisit = q.labels.includes('revisit')

  const visited = isVisited(q)

  // any interaction (opening, labelling, editing) counts as a visit
  const markVisited = () => {
    if (visited) return
    keepVisible.add(q.id)
    patchQuestion(q.id, { visited: true })
  }
  const toggleVisited = () => {
    keepVisible.add(q.id)
    patchQuestion(q.id, { visited: !visited })
  }

  const toggleLabel = (l: Label) => {
    keepVisible.add(q.id)
    patchQuestion(q.id, { visited: true, labels: q.labels.includes(l) ? q.labels.filter((x) => x !== l) : [...q.labels, l] })
  }

  const save = async () => {
    keepVisible.add(q.id)
    await patchQuestion(q.id, { visited: true, question: draft.question.trim() || 'Untitled', answer: draft.answer, hints: draft.hints.filter((h) => h.trim()) })
    setEdit(false)
  }

  const [diagramInput, setDiagramInput] = useState('')
  const addDiagramFile = () => {
    const f = diagramInput.trim()
    if (f) addDiagram(q, f)
    setDiagramInput('')
  }

  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null)

  const onAnswerMouseUp = () => {
    const s = window.getSelection()
    const text = s?.toString().trim() ?? ''
    if (!s || s.isCollapsed || !text || text.includes('\n')) return setSel(null)
    const r = s.getRangeAt(0).getBoundingClientRect()
    setSel({ text, x: r.left + r.width / 2, y: r.top })
  }

  const applyHighlight = async (c: string) => {
    if (!sel) return
    const i = q.answer.indexOf(sel.text)
    if (i < 0) { alert('Select plain text only (not across formatting) to highlight.'); return }
    await patchQuestion(q.id, { answer: `${q.answer.slice(0, i)}[${sel.text}](#hl-${c})${q.answer.slice(i + sel.text.length)}` })
    window.getSelection()?.removeAllRanges()
    setSel(null)
  }

  const removeHighlight = (text: string, c: string) =>
    patchQuestion(q.id, { answer: q.answer.replace(`[${text}](#hl-${c})`, text) })

  const wrapDraft = (c: string, ta: HTMLTextAreaElement | null) => {
    if (!ta || ta.selectionStart === ta.selectionEnd) return
    const t = draft.answer.slice(ta.selectionStart, ta.selectionEnd)
    setDraft({ ...draft, answer: `${draft.answer.slice(0, ta.selectionStart)}[${t}](#hl-${c})${draft.answer.slice(ta.selectionEnd)}` })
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
        <button className="card-title" onClick={() => { if (!open) markVisited(); setOpen(!open) }}>
          <ChevronDown size={16} className={open ? '' : 'rot-neg'} />
          <span>{q.question}</span>
        </button>
        <div className="card-tools">
          <button className="icon-btn" title={visited ? 'Visited - click to mark unvisited' : 'Unvisited - click to mark visited'} onClick={toggleVisited}>
            {visited ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
          <button className={`icon-btn ${revisit ? 'starred' : ''}`} title="Mark for revisit" onClick={() => toggleLabel('revisit')}>
            <Star size={16} fill={revisit ? 'currentColor' : 'none'} />
          </button>
          <button className="icon-btn" title="Edit" onClick={() => { setDraft({ question: q.question, answer: q.answer, hints: q.hints }); setEdit(true); setOpen(true); markVisited() }}><Pencil size={15} /></button>
          <button className="icon-btn" title="Delete" onClick={async () => { if (await askConfirm('Do you really want to delete this question?')) deleteQuestion(q.id) }}><Trash2 size={15} /></button>
        </div>
      </header>

      <div className="card-meta">
        {!visited && <span className="tag new-tag">new</span>}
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
              <label>Answer (markdown) — select text, then pick a colour to highlight</label>
              <div className="hl-bar">
                {HL.map((h) => (
                  <button key={h.id} type="button" className="hl-sw" title={h.name} style={{ background: h.color }}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => wrapDraft(h.id, document.getElementById(`ans-${q.id}`) as HTMLTextAreaElement)} />
                ))}
              </div>
              <textarea id={`ans-${q.id}`} rows={10} value={draft.answer} placeholder="Write your answer… supports markdown & code blocks" onChange={(e) => setDraft({ ...draft, answer: e.target.value })} />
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
              <label>Reference diagrams (bundled with the app, not synced per device)</label>
              <div className="diagram-list">
                {(q.diagrams ?? []).map((f) => (
                  <div className="diagram-chip" key={f}>
                    <span>{f}</span>
                    <button className="icon-btn tiny" onClick={() => removeDiagram(q, f)}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
              <div className="hint-row">
                <input placeholder="e.g. oauth-flow.png (place file in public/diagrams/)" value={diagramInput}
                  onChange={(e) => setDiagramInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDiagramFile())} />
                <button className="btn ghost small" onClick={addDiagramFile}><Plus size={13} /> Add</button>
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
              <div className="answer" onMouseUp={onAnswerMouseUp}>
                {q.answer.trim() ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    urlTransform={(u) => (u.startsWith('#hl-') ? u : defaultUrlTransform(u))}
                    components={{
                      a: ({ href, children, ...p }) => {
                        const m = href?.match(/^#hl-([ygbrp])$/)
                        if (!m) return <a href={href} {...p}>{children}</a>
                        return (
                          <mark className={`hl hl-${m[1]}`} title="Click to remove highlight"
                            onClick={() => typeof children === 'string' && removeHighlight(children, m[1])}>{children}</mark>
                        )
                      },
                    }}
                  >{q.answer}</ReactMarkdown>
                ) : <p className="muted">No answer yet — click edit to add one.</p>}
              </div>
              {sel && createPortal(
                <div className="hl-pop" style={{ left: sel.x, top: sel.y }} onMouseDown={(e) => e.preventDefault()}>
                  {HL.map((h) => <button key={h.id} className="hl-sw" title={h.name} style={{ background: h.color }} onClick={() => applyHighlight(h.id)} />)}
                </div>,
                document.body,
              )}
              {(q.diagrams ?? []).length > 0 && (
                <div className="diagrams">
                  {q.diagrams!.map((f) => (
                    <a key={f} href={`/diagrams/${f}`} target="_blank" rel="noreferrer" className="diagram-thumb">
                      <img src={`/diagrams/${f}`} alt={f} loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden') }} />
                      <span className="diagram-missing hidden"><ImageOff size={14} /> {f} not found in public/diagrams/</span>
                    </a>
                  ))}
                </div>
              )}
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
