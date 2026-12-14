import { useState } from 'react'
import { ChevronRight, Plus, Pencil, Trash2, Folder, FolderOpen, Palette, Library, ArrowUp, ArrowDown } from 'lucide-react'
import { addTopic, db, deleteTopic, moveTopic } from '../db'
import { askConfirm } from './ConfirmHost'
import { PALETTE, themeFor } from '../theme'
import type { Topic } from '../types'

interface Props {
  topics: Topic[]
  counts: Map<string, number>
  mastered: Map<string, number>
  selected: string | null
  onSelect: (id: string | null) => void
}

function Ring({ done, all }: { done: number; all: number }) {
  const r = 8
  const c = 2 * Math.PI * r
  const pct = all ? done / all : 0
  return (
    <em className="ring" title={`${done} of ${all} mastered`}>
      <svg width="22" height="22" viewBox="0 0 22 22">
        <circle cx="11" cy="11" r={r} className="ring-bg" />
        <circle cx="11" cy="11" r={r} className="ring-fg" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 11 11)" />
      </svg>
      <b>{all}</b>
    </em>
  )
}

export default function Sidebar({ topics, counts, mastered, selected, onSelect }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [adding, setAdding] = useState<string | null>(null) // parent id ('' = root)
  const [editing, setEditing] = useState<string | null>(null)
  const [picking, setPicking] = useState<string | null>(null)

  const children = (pid: string) => topics.filter((t) => t.parentId === pid).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))

  const totalOf = (m: Map<string, number>, id: string): number => (m.get(id) ?? 0) + children(id).reduce((s, c) => s + totalOf(m, c.id), 0)
  const total = (id: string) => totalOf(counts, id)

  const commitAdd = async (parent: string, name: string) => {
    setAdding(null)
    if (!name.trim()) return
    const t = await addTopic(name.trim(), parent)
    if (parent) setOpen((o) => ({ ...o, [parent]: true }))
    onSelect(t.id)
  }

  const remove = async (t: Topic) => {
    if (!(await askConfirm(`Do you really want to delete "${t.name}" with all its subtopics, questions and images?`))) return
    await deleteTopic(t.id)
    if (selected === t.id) onSelect(null)
  }

  type DropPos = 'before' | 'after' | 'into'
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ id: string; pos: DropPos } | null>(null)

  const dropPos = (e: React.DragEvent): DropPos => {
    const r = e.currentTarget.getBoundingClientRect()
    const y = (e.clientY - r.top) / r.height
    return y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'into'
  }

  const endDrag = () => { setDragId(null); setOver(null) }

  const dropOn = async (target: Topic, pos: DropPos) => {
    const id = dragId
    endDrag()
    if (!id || id === target.id) return
    if (pos === 'into') {
      await moveTopic(id, target.id, null)
      setOpen((o) => ({ ...o, [target.id]: true }))
    } else if (pos === 'before') {
      await moveTopic(id, target.parentId, target.id)
    } else {
      const sibs = children(target.parentId).filter((s) => s.id !== id)
      const next = sibs[sibs.findIndex((s) => s.id === target.id) + 1]
      await moveTopic(id, target.parentId, next?.id ?? null)
    }
  }

  const shift = async (t: Topic, dir: -1 | 1) => {
    const sibs = children(t.parentId)
    const i = sibs.findIndex((s) => s.id === t.id)
    if (dir < 0 && i > 0) await moveTopic(t.id, t.parentId, sibs[i - 1].id)
    if (dir > 0 && i < sibs.length - 1) await moveTopic(t.id, t.parentId, sibs[i + 2]?.id ?? null)
  }

  const NameInput = ({ initial, onDone }: { initial: string; onDone: (v: string) => void }) => (
    <input
      autoFocus
      className="inline-input"
      defaultValue={initial}
      placeholder="Name…"
      onBlur={(e) => onDone(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone((e.target as HTMLInputElement).value)
        if (e.key === 'Escape') onDone('')
      }}
    />
  )

  const render = (pid: string, depth: number) =>
    children(pid).map((t) => {
      const kids = children(t.id)
      const isOpen = open[t.id] ?? false
      const theme = themeFor(t.id, topics)!
      const FolderIcon = isOpen && kids.length ? FolderOpen : Folder
      return (
        <div key={t.id} className={depth === 0 ? 'tree-group' : ''} style={{ '--cat': theme.color } as React.CSSProperties}>
          <div
            className={`tree-row cat ${depth === 0 ? 'root' : ''} ${selected === t.id ? 'active' : ''} ${over?.id === t.id ? `drop-${over.pos}` : ''} ${dragId === t.id ? 'dragging' : ''}`}
            style={{ paddingLeft: 8 + depth * 14 }}
            draggable={editing !== t.id}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); setDragId(t.id) }}
            onDragEnd={endDrag}
            onDragOver={(e) => {
              if (!dragId || dragId === t.id) return
              e.preventDefault()
              e.stopPropagation()
              const pos = dropPos(e)
              if (over?.id !== t.id || over.pos !== pos) setOver({ id: t.id, pos })
            }}
            onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropOn(t, dropPos(e)) }}
          >
            <button className="icon-btn tiny" onClick={() => setOpen((o) => ({ ...o, [t.id]: !isOpen }))} style={{ visibility: kids.length || adding === t.id ? 'visible' : 'hidden' }}>
              <ChevronRight size={14} className={isOpen ? 'rot' : ''} />
            </button>
            {editing === t.id ? (
              <NameInput
                initial={t.name}
                onDone={async (v) => {
                  setEditing(null)
                  if (v.trim()) await db.topics.update(t.id, { name: v.trim() })
                }}
              />
            ) : (
              <button className="tree-name" onClick={() => onSelect(t.id)} title={t.name}>
                <FolderIcon size={16} className="folder-ico" fill="currentColor" fillOpacity={0.22} /> <span>{t.name}</span>
                <Ring done={totalOf(mastered, t.id)} all={total(t.id)} />
              </button>
            )}
            <span className="row-actions">
              {depth === 0 && <button className="icon-btn tiny" title="Change colour" onClick={() => setPicking(picking === t.id ? null : t.id)}><Palette size={12} /></button>}
              <button className="icon-btn tiny" title="Move up" onClick={() => shift(t, -1)}><ArrowUp size={12} /></button>
              <button className="icon-btn tiny" title="Move down" onClick={() => shift(t, 1)}><ArrowDown size={12} /></button>
              <button className="icon-btn tiny" title="Add subtopic" onClick={() => { setAdding(t.id); setOpen((o) => ({ ...o, [t.id]: true })) }}><Plus size={13} /></button>
              <button className="icon-btn tiny" title="Rename" onClick={() => setEditing(t.id)}><Pencil size={12} /></button>
              <button className="icon-btn tiny" title="Delete" onClick={() => remove(t)}><Trash2 size={12} /></button>
            </span>
          </div>
          {picking === t.id && (
            <div className="swatches" style={{ paddingLeft: 30 }}>
              {PALETTE.map((p) => (
                <button
                  key={p.id}
                  title={p.name}
                  className={`swatch ${theme.id === p.id ? 'on' : ''}`}
                  style={{ background: p.color }}
                  onClick={async () => { await db.topics.update(t.id, { color: p.id }); setPicking(null) }}
                />
              ))}
            </div>
          )}
          {isOpen && (
            <>
              {adding === t.id && (
                <div style={{ paddingLeft: 30 + depth * 14 }}><NameInput initial="" onDone={(v) => commitAdd(t.id, v)} /></div>
              )}
              {render(t.id, depth + 1)}
            </>
          )}
        </div>
      )
    })

  return (
    <aside className="sidebar">
      <div className="side-head">
        <span className="side-title">Topics</span>
        <button className="icon-btn" title="Add topic" onClick={() => setAdding('')}><Plus size={16} /></button>
      </div>
      <button className={`tree-row all ${selected === null ? 'active' : ''}`} onClick={() => onSelect(null)}>
        <span className="tree-name"><Library size={16} /> <span>All questions</span></span>
      </button>
      {adding === '' && <div style={{ padding: '2px 8px' }}><NameInput initial="" onDone={(v) => commitAdd('', v)} /></div>}
      <div
        className={`tree ${over?.id === '' ? 'drop-root' : ''}`}
        onDragOver={(e) => { if (dragId) { e.preventDefault(); if (over?.id !== '') setOver({ id: '', pos: 'into' }) } }}
        onDrop={async (e) => { e.preventDefault(); const id = dragId; endDrag(); if (id) await moveTopic(id, '', null) }}
      >
        {render('', 0)}
        {dragId && <div className="root-drop">Drop here to move to the top level</div>}
      </div>
    </aside>
  )
}
