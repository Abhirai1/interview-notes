import { useState } from 'react'
import { createPortal } from 'react-dom'
import { clearSyncConfig, getSyncConfig, setSyncConfig, syncNow } from '../sync'

export default function SyncDialog({ onClose }: { onClose: () => void }) {
  const cfg = getSyncConfig()
  const [token, setToken] = useState(cfg.token)
  const [gist, setGist] = useState(cfg.gistId)
  const [msg, setMsg] = useState(cfg.last ? `Last synced ${new Date(cfg.last).toLocaleString()}` : '')
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    setMsg('Syncing…')
    try {
      setSyncConfig(token, gist)
      const id = await syncNow()
      setGist(id)
      setMsg(`Synced ✔ ${new Date().toLocaleTimeString()}`)
    } catch (e) {
      setMsg(`Failed: ${(e as Error).message}`)
    }
    setBusy(false)
  }

  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sync-dlg" onClick={(e) => e.stopPropagation()}>
        <h3>Cross-device sync</h3>
        <p className="muted">
          Stores your edits, labels, highlights and review progress in a <b>private GitHub Gist</b>. Create a token at GitHub → Settings → Developer settings → Personal access tokens (classic) with only the <code>gist</code> scope. On your other device, enter the same token and the Gist ID shown here.
        </p>
        <label>Token<input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_…" /></label>
        <label>Gist ID<input value={gist} onChange={(e) => setGist(e.target.value)} placeholder="auto-created on first sync" /></label>
        <p className="muted">Images are not synced. Edits merge by last-modified time.</p>
        <div className="sync-row">
          <button className="btn" disabled={busy || !token} onClick={run}>Sync now</button>
          <button className="btn ghost" onClick={() => { clearSyncConfig(); setToken(''); setGist(''); setMsg('Sync disconnected') }}>Disconnect</button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
        <div className="sync-msg">{msg}</div>
      </div>
    </div>,
    document.body,
  )
}
