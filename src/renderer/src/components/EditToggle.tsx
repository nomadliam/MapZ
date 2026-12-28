import { useEffect, useRef } from 'react'
import { Lock, Pencil } from 'lucide-react'

interface EditToggleProps {
  interactive: boolean
  onToggle: (interactive: boolean) => Promise<void>
}

export function EditToggle({ interactive, onToggle }: EditToggleProps): React.JSX.Element {
  const interactiveRef = useRef(interactive)
  const overPill = useRef(false)
  const passingThrough = useRef(!interactive)

  useEffect(() => {
    interactiveRef.current = interactive
    passingThrough.current = !interactive
  }, [interactive])

  const reclaimClicks = (): void => {
    overPill.current = true
    if (interactiveRef.current || !passingThrough.current) return
    passingThrough.current = false
    void window.api.setIgnoreMouseEvents(false)
  }

  const releaseClicks = (): void => {
    overPill.current = false
    if (interactiveRef.current) return
    passingThrough.current = true
    void window.api.setIgnoreMouseEvents(true, true)
  }

  const toggle = (): void => {
    const next = !interactiveRef.current
    interactiveRef.current = next
    void onToggle(next).then(() => {
      if (!next && overPill.current) {
        passingThrough.current = false
        void window.api.setIgnoreMouseEvents(false)
      }
    })
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={interactive}
      title={
        interactive
          ? 'Lock overlay and pass clicks to the game (F9)'
          : 'Edit and move the overlay (F9)'
      }
      onClick={toggle}
      onMouseEnter={reclaimClicks}
      onMouseMove={reclaimClicks}
      onMouseLeave={releaseClicks}
      className={`no-drag inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-lg ${
        interactive
          ? 'border-slate-600 bg-slate-900 text-slate-200 hover:border-sky-500/70 hover:text-white'
          : 'border-emerald-400/60 bg-slate-950/95 text-emerald-200'
      }`}
    >
      {interactive ? <Lock size={12} /> : <Pencil size={12} />}
      <span>{interactive ? 'Lock / Click-Through' : 'Edit / Move Overlay'}</span>
      <kbd className="rounded border border-current/30 px-1 font-mono text-[9px] opacity-80">
        F9
      </kbd>
    </button>
  )
}
