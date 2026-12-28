import { useEffect, useRef, useState } from 'react'
import type { MapFocus, PersistedState, Pin, PinKind, Profile, SaveState, ToolMode } from './types'
import { createProfile, nextProfileName, parsePersisted, updateProfile } from './lib/persist'
import { WINDOW_PRESETS } from './lib/builtinMaps'
import { PIN_STYLES } from './lib/pinIcons'
import { TitleBar } from './components/TitleBar'
import { TacticalMap } from './components/TacticalMap'
import { JournalPane } from './components/JournalPane'
import { LoadMapDialog } from './components/LoadMapDialog'

function App(): React.JSX.Element {
  const [state, setState] = useState<PersistedState | null>(null)
  const [tool, setTool] = useState<ToolMode>('pan')
  const [pinKind, setPinKind] = useState<PinKind>('base')
  const [customColor, setCustomColor] = useState('#e2e8f0')
  const [interactive, setInteractive] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [mapOpen, setMapOpen] = useState(false)
  const [focus, setFocus] = useState<MapFocus | null>(null)
  const [split, setSplit] = useState(0.6)
  const hydrated = useRef(false)
  const splitReady = useRef(false)
  const splitRef = useRef(split)
  const rowRef = useRef<HTMLDivElement>(null)

  const hasBridge = typeof window.api !== 'undefined'

  useEffect(() => {
    if (!hasBridge) return
    let active = true
    void window.api.loadData().then((raw) => {
      if (!active) return
      setState(parsePersisted(raw))
    })
    return () => {
      active = false
    }
  }, [hasBridge])

  useEffect(() => {
    if (!hasBridge) return
    return window.api.onInteractiveModeChanged((value) => {
      setInteractive(value)
      if (!value) setMapOpen(false)
    })
  }, [hasBridge])

  useEffect(() => {
    if (!state || splitReady.current) return
    splitReady.current = true
    setSplit(state.mapSplit)
  }, [state])

  useEffect(() => {
    if (!state) return
    if (!hydrated.current) {
      hydrated.current = true
      return
    }
    setSaveState('saving')
    const timer = window.setTimeout(() => {
      void window.api.saveData(JSON.stringify(state)).then(() => {
        setSaveState('saved')
      })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [state])

  if (!hasBridge) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 p-6 text-center text-sm text-slate-300">
        MapZ runs in its desktop window.
      </div>
    )
  }

  if (!state) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-slate-400">
        Opening MapZ…
      </div>
    )
  }

  const profile =
    state.profiles.find((item) => item.id === state.activeProfileId) ?? state.profiles[0]

  const patchProfile = (patch: Partial<Profile>): void => {
    setState((current) => (current ? updateProfile(current, profile.id, patch) : current))
  }

  const setInteractiveMode = (next: boolean): Promise<void> => {
    setInteractive(next)
    if (!next) setMapOpen(false)
    return window.api.setInteractiveMode(next)
  }

  const startResize = (event: React.PointerEvent<HTMLButtonElement>): void => {
    event.preventDefault()
    event.stopPropagation()
    const originX = event.screenX
    const originY = event.screenY
    const originW = window.innerWidth
    const originH = window.innerHeight
    let width = originW
    let height = originH
    const move = (ev: PointerEvent): void => {
      width = originW + ev.screenX - originX
      height = originH + ev.screenY - originY
      void window.api.resizeWindow(width, height)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setState((current) =>
        current
          ? {
              ...current,
              sizePreset: 'custom',
              windowWidth: Math.round(Math.max(420, width)),
              windowHeight: Math.round(Math.max(280, height))
            }
          : current
      )
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const startSplit = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!interactive) return
    event.preventDefault()
    const row = rowRef.current
    if (!row) return
    const bounds = row.getBoundingClientRect()
    const move = (ev: PointerEvent): void => {
      const ratio = Math.min(0.82, Math.max(0.28, (ev.clientX - bounds.left) / bounds.width))
      splitRef.current = ratio
      setSplit(ratio)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const mapSplit = splitRef.current
      setState((current) => (current ? { ...current, mapSplit } : current))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div className="relative h-full w-full p-1.5">
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-100 shadow-2xl">
        <TitleBar
          interactive={interactive}
          profile={profile}
          profiles={state.profiles}
          sizePreset={state.sizePreset}
          opacity={state.opacity}
          saveState={saveState}
          mirrorUrl={state.updateMirrorUrl}
          onToggleInteractive={setInteractiveMode}
          onSelectProfile={(id) =>
            setState((current) => (current ? { ...current, activeProfileId: id } : current))
          }
          onRenameProfile={(name) => patchProfile({ name })}
          onAddProfile={() => {
            const created = createProfile(nextProfileName(state.profiles))
            setState((current) =>
              current
                ? {
                    ...current,
                    profiles: [...current.profiles, created],
                    activeProfileId: created.id
                  }
                : current
            )
          }}
          onDeleteProfile={() => {
            setState((current) => {
              if (!current || current.profiles.length < 2) return current
              const profiles = current.profiles.filter((item) => item.id !== profile.id)
              const activeProfileId = profiles.some((item) => item.id === current.activeProfileId)
                ? current.activeProfileId
                : profiles[0].id
              return { ...current, profiles, activeProfileId }
            })
          }}
          onSize={(preset) => {
            const size = WINDOW_PRESETS[preset]
            setState((current) =>
              current
                ? {
                    ...current,
                    sizePreset: preset,
                    windowWidth: size.width,
                    windowHeight: size.height
                  }
                : current
            )
            void window.api.setWindowSize(preset)
          }}
          onOpacity={(value) => {
            const opacity = Math.min(1, Math.max(0.3, value))
            setState((current) => (current ? { ...current, opacity } : current))
            void window.api.setOpacity(opacity)
          }}
          onLoadMap={() => setMapOpen(true)}
          onMirrorUrl={(updateMirrorUrl) =>
            setState((current) => (current ? { ...current, updateMirrorUrl } : current))
          }
        />
        <div ref={rowRef} className="flex min-h-0 flex-1">
          <div className="min-h-0 min-w-0" style={{ width: `${split * 100}%` }}>
            <TacticalMap
              profile={profile}
              tool={tool}
              pinKind={pinKind}
              customColor={customColor}
              interactive={interactive}
              focus={focus}
              onTool={setTool}
              onPinKind={setPinKind}
              onCustomColor={setCustomColor}
              onAddPin={(x, y) => {
                const pin: Pin = {
                  id: crypto.randomUUID(),
                  kind: pinKind,
                  label: PIN_STYLES[pinKind].label,
                  x,
                  y,
                  ...(pinKind === 'custom' ? { color: customColor } : {})
                }
                patchProfile({ pins: [...profile.pins, pin] })
              }}
              onAddRoutePoint={(x, y) => patchProfile({ route: [...profile.route, { x, y }] })}
              onRenamePin={(id, label) =>
                patchProfile({
                  pins: profile.pins.map((pin) => (pin.id === id ? { ...pin, label } : pin))
                })
              }
              onDeletePin={(id) =>
                patchProfile({ pins: profile.pins.filter((pin) => pin.id !== id) })
              }
              onClearRoute={() => patchProfile({ route: [] })}
            />
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize map and notes"
            title="Drag to resize the map and notes"
            className={`no-drag group relative z-20 w-2 shrink-0 ${interactive ? 'cursor-col-resize' : ''}`}
            onPointerDown={startSplit}
          >
            <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-slate-700 group-hover:bg-sky-400" />
          </div>
          <div className="min-h-0 min-w-0 flex-1">
            <JournalPane
              profile={profile}
              interactive={interactive}
              saveState={saveState}
              onNotes={(notes) => patchProfile({ notes })}
              onRenamePin={(id, label) =>
                patchProfile({
                  pins: profile.pins.map((pin) => (pin.id === id ? { ...pin, label } : pin))
                })
              }
              onDeletePin={(id) =>
                patchProfile({ pins: profile.pins.filter((pin) => pin.id !== id) })
              }
              onFocusPin={(pin) => setFocus({ x: pin.x, y: pin.y, nonce: Date.now() })}
            />
          </div>
        </div>
        {mapOpen && interactive && (
          <LoadMapDialog
            mapImageUrl={profile.mapImageUrl}
            mapFileName={profile.mapFileName}
            mapScaleMeters={profile.mapScaleMeters}
            onClose={() => setMapOpen(false)}
            onApply={(next) => {
              patchProfile({ ...next, mapExplicit: true })
              setMapOpen(false)
            }}
          />
        )}
      </div>
      {interactive && (
        <button
          type="button"
          aria-label="Resize window"
          title="Drag to resize"
          className="resize-corner no-drag"
          onPointerDown={startResize}
        />
      )}
    </div>
  )
}

export default App
