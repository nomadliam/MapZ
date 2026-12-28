import { useRef, useState } from 'react'
import { Clock, Trash2 } from 'lucide-react'
import type { Pin, Profile, SaveState } from '../types'
import { formatMeters, toWorld } from '../lib/geo'
import { pinColor } from '../lib/pinIcons'

interface JournalPaneProps {
  profile: Profile
  interactive: boolean
  saveState: SaveState
  onNotes: (notes: string) => void
  onRenamePin: (id: string, label: string) => void
  onDeletePin: (id: string) => void
  onFocusPin: (pin: Pin) => void
}

export function JournalPane({
  profile,
  interactive,
  saveState,
  onNotes,
  onRenamePin,
  onDeletePin,
  onFocusPin
}: JournalPaneProps): React.JSX.Element {
  const [tab, setTab] = useState<'notes' | 'waypoints'>('notes')
  const notesRef = useRef<HTMLTextAreaElement>(null)

  const insertTimestamp = (): void => {
    const field = notesRef.current
    const now = new Date()
    const stamp = `[${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}] `
    if (!field) {
      onNotes(`${profile.notes}${stamp}`)
      return
    }
    const start = field.selectionStart
    const end = field.selectionEnd
    const next = profile.notes.slice(0, start) + stamp + profile.notes.slice(end)
    onNotes(next)
    requestAnimationFrame(() => {
      field.focus()
      const cursor = start + stamp.length
      field.setSelectionRange(cursor, cursor)
    })
  }

  if (!interactive) {
    return (
      <aside className="flex h-full min-h-0 w-full min-w-0 flex-col bg-slate-950/50">
        <div className="border-b border-slate-800 px-2 py-1 text-[10px] uppercase tracking-wider text-slate-500">
          Field notes
        </div>
        <div className="min-h-0 flex-1 overflow-hidden px-2 py-1.5 text-[11px] leading-relaxed whitespace-pre-wrap text-slate-300">
          {profile.notes.trim() ? profile.notes : 'No session notes.'}
        </div>
        <div className="border-t border-slate-800 px-2 py-1 text-[10px] uppercase tracking-wider text-slate-500">
          Waypoints
        </div>
        <ul className="max-h-[40%] overflow-hidden">
          {profile.pins.length === 0 && (
            <li className="px-2 py-1.5 text-[11px] text-slate-500">No waypoints.</li>
          )}
          {profile.pins.map((pin) => (
            <li
              key={pin.id}
              className="truncate px-2 py-0.5 text-[11px]"
              style={{ color: pinColor(pin.kind, pin.color) }}
            >
              {pin.label}
              <span className="ml-1 font-mono text-[10px] text-slate-500">
                {coords(pin, profile)}
              </span>
            </li>
          ))}
        </ul>
      </aside>
    )
  }

  return (
    <aside className="flex h-full min-h-0 w-full min-w-0 flex-col bg-slate-950/40">
      <div className="flex items-center gap-1 border-b border-slate-800 px-1.5 py-1">
        <TabButton active={tab === 'notes'} onClick={() => setTab('notes')}>
          Notes
        </TabButton>
        <TabButton active={tab === 'waypoints'} onClick={() => setTab('waypoints')}>
          Waypoints
          <span className="ml-1 text-slate-500">{profile.pins.length}</span>
        </TabButton>
        <span
          className={`ml-auto pr-1 text-[10px] ${saveState === 'saving' ? 'text-amber-300' : 'text-slate-500'}`}
        >
          {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : ''}
        </span>
      </div>
      {tab === 'notes' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              Session journal
            </span>
            <button
              type="button"
              onClick={insertTimestamp}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
            >
              <Clock size={11} />
              [HH:MM]
            </button>
          </div>
          <textarea
            ref={notesRef}
            value={profile.notes}
            onChange={(event) => onNotes(event.target.value)}
            spellCheck={false}
            placeholder="Stash codes, convoy times, who you are running with…"
            className="min-h-0 flex-1 resize-none bg-transparent px-2 pb-2 text-xs leading-relaxed text-slate-100 outline-none placeholder:text-slate-600"
          />
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {profile.pins.length === 0 && (
            <li className="px-2 py-3 text-[11px] leading-relaxed text-slate-500">
              No waypoints on this profile. Choose Drop Pin and click the map.
            </li>
          )}
          {profile.pins.map((pin) => (
            <li
              key={pin.id}
              className="flex items-center gap-1 border-b border-slate-800/80 px-2 py-1"
            >
              <button
                type="button"
                title="Show on map"
                onClick={() => onFocusPin(pin)}
                className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: pinColor(pin.kind, pin.color) }}
              />
              <div className="min-w-0 flex-1">
                <input
                  value={pin.label}
                  onChange={(event) => onRenamePin(pin.id, event.target.value)}
                  className="w-full bg-transparent text-[11px] text-slate-100 outline-none"
                />
                <button
                  type="button"
                  onClick={() => onFocusPin(pin)}
                  className="font-mono text-[10px] text-slate-500 hover:text-sky-300"
                >
                  {coords(pin, profile)}
                </button>
              </div>
              <button
                type="button"
                title="Delete waypoint"
                onClick={() => onDeletePin(pin.id)}
                className="rounded p-1 text-slate-500 hover:bg-red-500/15 hover:text-red-200"
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

function TabButton({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-2 py-1 text-[11px] ${
        active ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  )
}

function coords(pin: Pin, profile: Profile): string {
  if (!profile.mapWidthPx) return '—'
  const world = toWorld(pin.x, pin.y, profile.mapWidthPx, profile.mapScaleMeters)
  return `${formatMeters(world.x)}, ${formatMeters(world.y)}`
}
