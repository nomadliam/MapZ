import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Settings } from 'lucide-react'
import type { UpdateStatus } from '../types'

interface UpdateControlsProps {
  mirrorUrl: string
  onMirrorUrl: (url: string) => void
}

export function UpdateControls({ mirrorUrl, onMirrorUrl }: UpdateControlsProps): React.JSX.Element {
  const [version, setVersion] = useState('0.0.0')
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    void window.api.getAppVersion().then((value) => {
      if (active) setVersion(value)
    })
    const unsubscribe = window.api.onUpdateStatus((payload) => {
      if (active) setStatus(payload)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const check = (): void => {
    void window.api.checkForUpdates(mirrorUrl)
  }

  const busy = status?.status === 'checking' || status?.status === 'downloading'
  const statusLabel = describeStatus(status, version)

  return (
    <div ref={rootRef} className="no-drag relative flex items-center gap-1">
      {status?.status === 'ready' ? (
        <button
          type="button"
          onClick={() => void window.api.installUpdate()}
          className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/30"
        >
          Restart to Update
        </button>
      ) : (
        <span
          title={status?.status === 'error' ? status.message : undefined}
          className={`rounded-full border px-2 py-1 text-[11px] ${
            status?.status === 'error'
              ? 'border-red-400/40 text-red-300'
              : 'border-slate-700 text-slate-300'
          }`}
        >
          {statusLabel}
        </span>
      )}
      <button
        type="button"
        title="Check for updates"
        disabled={busy}
        onClick={check}
        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
      >
        <RefreshCw size={13} className={status?.status === 'checking' ? 'animate-spin' : ''} />
      </button>
      <button
        type="button"
        title="Update mirror settings"
        onClick={() => setOpen((value) => !value)}
        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        <Settings size={13} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-lg border border-slate-700 bg-slate-900 p-2.5 shadow-2xl">
          <label
            className="block text-[10px] uppercase tracking-wide text-slate-400"
            htmlFor="mirror-url"
          >
            Update mirror URL
          </label>
          <input
            id="mirror-url"
            value={mirrorUrl}
            placeholder="https://updates.example.com"
            onChange={(event) => onMirrorUrl(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 outline-none focus:border-sky-500"
          />
          <p className="mt-1.5 text-[10px] leading-snug text-slate-500">
            Optional generic feed for Cloudflare R2, S3, or your own domain when GitHub is blocked.
            Leave empty to use GitHub releases. Saved with your profiles.
          </p>
        </div>
      )}
    </div>
  )
}

function describeStatus(status: UpdateStatus | null, version: string): string {
  if (!status) return `v${version}`
  switch (status.status) {
    case 'checking':
      return 'Checking…'
    case 'available':
      return `Updating ${status.version}…`
    case 'downloading':
      return `Updating ${status.percent}%…`
    case 'up-to-date':
      return 'Up to date'
    case 'dev-mode':
      return 'Dev build'
    case 'error':
      return 'Update error'
    case 'ready':
      return `v${status.version}`
    default:
      return `v${version}`
  }
}
