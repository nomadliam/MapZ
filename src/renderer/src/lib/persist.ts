import type { PersistedState, Pin, PinKind, Profile, RoutePoint, SizePreset } from '../types'
import { DEFAULT_MAP, WINDOW_PRESETS } from './builtinMaps'

const PIN_KINDS = new Set<PinKind>(['base', 'stash', 'loot', 'danger', 'objective', 'custom'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asPositive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function positiveOr(value: unknown, fallback: number): number {
  return asPositive(value) ?? fallback
}

export function createProfile(name: string): Profile {
  return {
    id: crypto.randomUUID(),
    name,
    mapImageUrl: null,
    mapFileName: null,
    mapWidthPx: null,
    mapHeightPx: null,
    mapScaleMeters: 15360,
    mapExplicit: true,
    pins: [],
    route: [],
    notes: ''
  }
}

export function createDefaultState(): PersistedState {
  const profile: Profile = {
    ...createProfile('DayZ - Chernarus'),
    mapImageUrl: DEFAULT_MAP.url,
    mapFileName: DEFAULT_MAP.label,
    mapWidthPx: DEFAULT_MAP.width,
    mapHeightPx: DEFAULT_MAP.height,
    mapScaleMeters: DEFAULT_MAP.scaleMeters,
    mapExplicit: true
  }
  return {
    activeProfileId: profile.id,
    opacity: 0.85,
    sizePreset: 'medium',
    windowWidth: WINDOW_PRESETS.medium.width,
    windowHeight: WINDOW_PRESETS.medium.height,
    mapSplit: 0.6,
    updateMirrorUrl: '',
    profiles: [profile]
  }
}

function sanitizePin(value: unknown): Pin | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || !PIN_KINDS.has(value.kind as PinKind)) return null
  const x = asNumber(value.x, Number.NaN)
  const y = asNumber(value.y, Number.NaN)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  const pin: Pin = {
    id: value.id,
    kind: value.kind as PinKind,
    label: asString(value.label, 'Pin'),
    x,
    y
  }
  if (typeof value.color === 'string' && value.color.length > 0) pin.color = value.color
  return pin
}

function sanitizeRoutePoint(value: unknown): RoutePoint | null {
  if (!isRecord(value)) return null
  const x = asNumber(value.x, Number.NaN)
  const y = asNumber(value.y, Number.NaN)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

function sanitizeProfile(value: unknown): Profile | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const pins = Array.isArray(value.pins)
    ? value.pins.map(sanitizePin).filter((pin): pin is Pin => pin !== null)
    : []
  const route = Array.isArray(value.route)
    ? value.route.map(sanitizeRoutePoint).filter((point): point is RoutePoint => point !== null)
    : []
  return {
    id: value.id,
    name: asString(value.name, 'Untitled').trim() || 'Untitled',
    mapImageUrl: typeof value.mapImageUrl === 'string' ? value.mapImageUrl : null,
    mapFileName: typeof value.mapFileName === 'string' ? value.mapFileName : null,
    mapWidthPx: asPositive(value.mapWidthPx),
    mapHeightPx: asPositive(value.mapHeightPx),
    mapScaleMeters: Math.max(1, asNumber(value.mapScaleMeters, 15360)),
    mapExplicit: value.mapExplicit === true,
    pins,
    route,
    notes: asString(value.notes)
  }
}

function sanitizeSize(value: unknown): SizePreset {
  return value === 'small' || value === 'medium' || value === 'large' || value === 'custom'
    ? value
    : 'medium'
}

function clampSplit(value: unknown): number {
  const split = asNumber(value, 0.6)
  return Math.min(0.82, Math.max(0.28, split))
}

const RETIRED_MAPS = ['DayZ English.png', 'Chenarus_hiking_v1.png', 'ChernarusV1.png']

function usesRetiredMap(profile: Profile): boolean {
  const url = profile.mapImageUrl ?? ''
  const retiredUrl =
    url.includes('DayZ%20English') ||
    url.includes('DayZ English') ||
    url.includes('Chenarus_hiking_v1') ||
    url.includes('ChernarusV1.png')
  const retiredName = RETIRED_MAPS.includes(profile.mapFileName ?? '')
  return retiredUrl || retiredName
}

function withDefaultMap(profile: Profile): Profile {
  const untouched =
    profile.pins.length === 0 && profile.route.length === 0 && profile.notes.trim() === ''
  const missing = !profile.mapImageUrl && !profile.mapExplicit
  if (!missing && !(untouched && usesRetiredMap(profile))) return profile
  return {
    ...profile,
    mapImageUrl: DEFAULT_MAP.url,
    mapFileName: DEFAULT_MAP.label,
    mapWidthPx: DEFAULT_MAP.width,
    mapHeightPx: DEFAULT_MAP.height,
    mapScaleMeters: DEFAULT_MAP.scaleMeters,
    mapExplicit: true
  }
}

export function parsePersisted(raw: string | null): PersistedState {
  if (!raw) return createDefaultState()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !Array.isArray(parsed.profiles)) return createDefaultState()
    const profiles = parsed.profiles
      .map(sanitizeProfile)
      .filter((profile): profile is Profile => profile !== null)
      .map(withDefaultMap)
    if (profiles.length === 0) return createDefaultState()
    const requested = asString(parsed.activeProfileId)
    const active = profiles.some((profile) => profile.id === requested) ? requested : profiles[0].id
    const opacity = asNumber(parsed.opacity, 0.85)
    const sizePreset = sanitizeSize(parsed.sizePreset)
    const presetSize = sizePreset === 'custom' ? WINDOW_PRESETS.medium : WINDOW_PRESETS[sizePreset]
    return {
      activeProfileId: active,
      opacity: Math.min(1, Math.max(0.3, opacity)),
      sizePreset,
      windowWidth: positiveOr(parsed.windowWidth, presetSize.width),
      windowHeight: positiveOr(parsed.windowHeight, presetSize.height),
      mapSplit: clampSplit(parsed.mapSplit),
      updateMirrorUrl: asString(parsed.updateMirrorUrl),
      profiles
    }
  } catch {
    return createDefaultState()
  }
}

export function updateProfile(
  state: PersistedState,
  profileId: string,
  patch: Partial<Profile>
): PersistedState {
  return {
    ...state,
    profiles: state.profiles.map((profile) =>
      profile.id === profileId ? { ...profile, ...patch } : profile
    )
  }
}

export function nextProfileName(profiles: Profile[]): string {
  const names = new Set(profiles.map((profile) => profile.name))
  if (!names.has('New Profile')) return 'New Profile'
  let index = 2
  while (names.has(`New Profile ${index}`)) index += 1
  return `New Profile ${index}`
}
