import L from 'leaflet'
import { renderToStaticMarkup } from 'react-dom/server'
import { Archive, Flag, Gem, House, MapPin, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { PinKind } from '../types'

export const PIN_STYLES: Record<PinKind, { label: string; color: string; icon: LucideIcon }> = {
  base: { label: 'Base', color: '#38bdf8', icon: House },
  stash: { label: 'Stash', color: '#a78bfa', icon: Archive },
  loot: { label: 'Loot', color: '#fbbf24', icon: Gem },
  danger: { label: 'Danger', color: '#f87171', icon: TriangleAlert },
  objective: { label: 'Objective', color: '#4ade80', icon: Flag },
  custom: { label: 'Custom', color: '#e2e8f0', icon: MapPin }
}

const iconCache = new Map<string, L.DivIcon>()

export function pinColor(kind: PinKind, customColor?: string): string {
  if (kind === 'custom' && customColor) return customColor
  return PIN_STYLES[kind].color
}

/** Leaflet divIcons built from Lucide SVGs so packaged builds never fetch marker PNGs. */
export function pinDivIcon(kind: PinKind, customColor?: string): L.DivIcon {
  const color = pinColor(kind, customColor)
  const key = `${kind}:${color}`
  const cached = iconCache.get(key)
  if (cached) return cached
  const Icon = PIN_STYLES[kind].icon
  const html = renderToStaticMarkup(
    <span className="mapz-pin-glyph" style={{ color, borderColor: color }}>
      <Icon size={15} strokeWidth={2.4} color={color} absoluteStrokeWidth />
    </span>
  )
  const icon = L.divIcon({
    className: 'mapz-pin',
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -18]
  })
  iconCache.set(key, icon)
  return icon
}
