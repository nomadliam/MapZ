export type SizePreset = 'small' | 'medium' | 'large' | 'custom'
export type PinKind = 'base' | 'stash' | 'loot' | 'danger' | 'objective' | 'custom'
export type ToolMode = 'pan' | 'pin' | 'route'
export type SaveState = 'idle' | 'saving' | 'saved'

export interface Pin {
  id: string
  kind: PinKind
  label: string
  x: number
  y: number
  color?: string
}

export interface RoutePoint {
  x: number
  y: number
}

export interface Profile {
  id: string
  name: string
  mapImageUrl: string | null
  mapFileName: string | null
  mapWidthPx: number | null
  mapHeightPx: number | null
  mapScaleMeters: number
  /** True once the user has chosen or cleared a map, so a blank choice is kept. */
  mapExplicit: boolean
  pins: Pin[]
  route: RoutePoint[]
  notes: string
}

export interface PersistedState {
  activeProfileId: string
  opacity: number
  sizePreset: SizePreset
  windowWidth: number
  windowHeight: number
  mapSplit: number
  updateMirrorUrl: string
  profiles: Profile[]
}

export type UpdateStatus =
  | { status: 'checking' }
  | { status: 'available'; version: string }
  | { status: 'up-to-date' }
  | { status: 'downloading'; percent: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string }
  | { status: 'dev-mode' }

export interface MapFocus {
  x: number
  y: number
  nonce: number
}
