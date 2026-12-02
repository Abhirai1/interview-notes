import { useEffect, useState } from 'react'

type Req = { message: string; resolve: (ok: boolean) => void }
let push: ((r: Req) => void) | null = null

export function askConfirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (push) push({ message, resolve })
    else resolve(window.confirm(message))
  })
}

export default function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null)
  useEffect(() => {
    push = setReq
    return () => { push = null }
  }, [])
  if (!req) return null
  const done = (ok: boolean) => { req.resolve(ok); setReq(null) }
  return (
    <div className="overlay" style={{ zIndex: 100 }} onMouseDown={(e) => e.target === e.currentTarget && done(false)}>
      <div className="sync-dlg" role="alertdialog">
        <h3>Are you sure?</h3>
        <p>{req.message}</p>
        <div className="sync-row">
          <button className="btn" style={{ background: '#dc2626', borderColor: '#dc2626', color: '#fff' }} autoFocus onClick={() => done(true)}>Yes, delete</button>
          <button className="btn ghost" onClick={() => done(false)}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
