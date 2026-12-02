import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ImagePlus, X } from 'lucide-react'
import { addImages, db, removeImage } from '../db'
import type { Question } from '../types'
import { askConfirm } from './ConfirmHost'

function Thumb({ blob, name, onOpen }: { blob: Blob; name: string; onOpen: (u: string) => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url ? <img src={url} alt={name} onClick={() => onOpen(url)} /> : null
}

export default function Attachments({ q }: { q: Question }) {
  const imgs = useLiveQuery(() => db.images.where('questionId').equals(q.id).toArray(), [q.id, q.imageIds.length])
  const input = useRef<HTMLInputElement>(null)
  const [zoom, setZoom] = useState<string | null>(null)

  return (
    <div className="attachments">
      <div className="att-head">
        <span>Attachments</span>
        <button className="btn ghost small" onClick={() => input.current?.click()}><ImagePlus size={14} /> Add image</button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { addImages(q, [...(e.target.files ?? [])]); e.target.value = '' }} />
      </div>
      {imgs && imgs.length > 0 && (
        <div className="thumbs">
          {imgs.map((i) => (
            <div className="thumb" key={i.id}>
              <Thumb blob={i.blob} name={i.name} onOpen={setZoom} />
              <button className="thumb-x" title="Remove attachment" onClick={async () => { if (await askConfirm('Do you really want to remove this image?')) removeImage(q, i.id) }}><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
      {(!imgs || imgs.length === 0) && <p className="muted small-text">Paste (Ctrl+V) or drop images while editing, or click “Add image”.</p>}
      {zoom && (
        <div className="lightbox" onClick={() => setZoom(null)}>
          <img src={zoom} alt="" />
        </div>
      )}
    </div>
  )
}
