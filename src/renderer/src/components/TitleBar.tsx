import { useState } from 'react'
import { EyeOff, Plus, Trash2, X } from 'lucide-react'
import logo from '../assets/logo.png'
import type { Profile, SaveState, SizePreset } from '../types'
import { WINDOW_PRESETS } from '../lib/builtinMaps'
import { EditToggle } from './EditToggle'
import { UpdateControls } from './UpdateControls'

interface TitleBarProps {
  interactive: boolean
  profile: Profile
  profiles: Profile[]
  sizePreset: SizePreset
  opacity: number
  saveState: SaveState
  mirrorUrl: string
  onToggleInteractive: (interactive: boolean) => Promise<void>
  onSelectProfile: (id: string) => void
  onRenameProfile: (name: string) => void
  onAddProfile: () => void
  onDeleteProfile: () => void
  onSize: (preset: keyof typeof WINDOW_PRESETS) => void
  onOpacity: (value: number) => void
  onLoadMap: () => void
  onMirrorUrl: (url: string) => void
}

const SIZES = ['small', 'medium', 'large'] as const

export function TitleBar({
  interactive,
  profile,
  profiles,
  sizePreset,
  opacity,
  saveState,
  mirrorUrl,
  onToggleInteractive,
  onSelectProfile,
  onRenameProfile,
  onAddProfile,
  onDeleteProfile,
  onSize,
  onOpacity,
  onLoadMap,
  onMirrorUrl
}: TitleBarProps): React.JSX.Element {
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <header className="no-drag relative z-30 shrink-0 border-b border-slate-800/80 px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className={`flex items-center gap-1.5 pr-1 ${interactive ? 'drag' : ''}`}>
          <img src={logo} alt="" className="h-4 w-4 shrink-0" draggable={false} />
          <span className="text-[11px] font-semibold tracking-[0.18em] text-slate-100">MAPZ</span>
          <kbd className="rounded border border-slate-600 px-1 font-mono text-[9px] text-slate-400">
            F8
          </kbd>
        </div>
        <EditToggle interactive={interactive} onToggle={onToggleInteractive} />
        {interactive && (
          <>
            <div className="mx-0.5 hidden h-4 w-px bg-slate-700 sm:block" />
            <div className="no-drag flex overflow-hidden rounded-md border border-slate-700">
              {SIZES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    onSize(preset)
                  }}
                  className={`px-2.5 py-1 text-[11px] font-medium ${
                    sizePreset === preset
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  {preset === 'small' ? 'S' : preset === 'medium' ? 'M' : 'L'}
                </button>
              ))}
            </div>
            <div className="drag h-4 min-w-8 flex-1" title="Drag to move" />
            <button
              type="button"
              onClick={() => void window.api.hideWindow()}
              className="no-drag inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              title="Hide overlay (F8)"
            >
              <EyeOff size={13} />
              Hide
            </button>
            <button
              type="button"
              onClick={() => void window.api.quitApp()}
              className="no-drag rounded-md p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-200"
              title="Close MapZ"
            >
              <X size={14} />
            </button>
          </>
        )}
        {!interactive && (
          <span className="text-[10px] uppercase tracking-wider text-slate-500">
            Click-through HUD
          </span>
        )}
      </div>
      {interactive && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {renaming ? (
            <input
              autoFocus
              value={profile.name}
              onChange={(event) => onRenameProfile(event.target.value)}
              onBlur={() => {
                if (!profile.name.trim()) onRenameProfile('Untitled')
                setRenaming(false)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') setRenaming(false)
              }}
              className="no-drag w-40 rounded-md border border-sky-600 bg-slate-950 px-1.5 py-1 text-[11px] outline-none"
            />
          ) : (
            <select
              value={profile.id}
              onChange={(event) => {
                setConfirmDelete(false)
                onSelectProfile(event.target.value)
              }}
              onDoubleClick={() => setRenaming(true)}
              title="Double-click to rename"
              className="no-drag max-w-[180px] rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100 outline-none"
            >
              {profiles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            title="New profile"
            onClick={onAddProfile}
            className="no-drag rounded-md border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            title={profiles.length === 1 ? 'At least one profile is required' : 'Delete profile'}
            disabled={profiles.length === 1}
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true)
                return
              }
              setConfirmDelete(false)
              onDeleteProfile()
            }}
            className="no-drag rounded-md border border-slate-700 px-1.5 py-1 text-[11px] text-slate-300 hover:bg-red-500/15 hover:text-red-200 disabled:opacity-40"
          >
            {confirmDelete ? 'Sure?' : <Trash2 size={13} />}
          </button>
          <label className="no-drag flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="sr-only">Overlay opacity</span>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.01}
              value={opacity}
              onChange={(event) => onOpacity(Number(event.target.value))}
              className="w-16 accent-sky-400"
            />
            <span className="w-8 font-mono text-slate-300">{Math.round(opacity * 100)}%</span>
          </label>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onLoadMap}
            className="no-drag rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 hover:border-sky-500/60"
          >
            Load Map
          </button>
          <span
            className={`text-[10px] ${saveState === 'saving' ? 'text-amber-300' : 'text-slate-500'}`}
          >
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : ''}
          </span>
          <span className="ml-auto" />
          <UpdateControls mirrorUrl={mirrorUrl} onMirrorUrl={onMirrorUrl} />
        </div>
      )}
    </header>
  )
}
