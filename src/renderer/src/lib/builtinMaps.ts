export interface BuiltinMap {
  id: string
  label: string
  detail: string
  fileName: string
  url: string
  width: number
  height: number
  scaleMeters: number
}

function bundledUrl(fileName: string): string {
  return `tactical-map://bundled/${encodeURIComponent(fileName)}`
}

/** Maps shipped with the app. Topo is the default. One pixel is one meter. */
export const BUILTIN_MAPS: BuiltinMap[] = [
  {
    id: 'chernarus-topo',
    label: 'Chernarus topo',
    detail: 'Topographic, v0.61',
    fileName: 'chernarusplus_topo_v0.61.png',
    url: bundledUrl('chernarusplus_topo_v0.61.png'),
    width: 15360,
    height: 15360,
    scaleMeters: 15360
  },
  {
    id: 'chernarus-sat',
    label: 'Chernarus satellite',
    detail: 'Satellite, v0.61',
    fileName: 'chernarusplus_sat_v0.61.png',
    url: bundledUrl('chernarusplus_sat_v0.61.png'),
    width: 15360,
    height: 15360,
    scaleMeters: 15360
  }
]

export const DEFAULT_MAP = BUILTIN_MAPS[0]

export const WINDOW_PRESETS = {
  small: { width: 520, height: 360 },
  medium: { width: 950, height: 620 },
  large: { width: 1380, height: 860 }
} as const
