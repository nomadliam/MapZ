import type { RoutePoint } from '../types'

export function metersPerPixel(widthPx: number, scaleMeters: number): number {
  if (widthPx <= 0) return 0
  return scaleMeters / widthPx
}

export function toWorld(
  x: number,
  y: number,
  widthPx: number,
  scaleMeters: number
): { x: number; y: number } {
  const scale = metersPerPixel(widthPx, scaleMeters)
  return { x: x * scale, y: y * scale }
}

export function formatMeters(value: number): string {
  return Math.round(value).toString()
}

export function routeLengthMeters(
  points: RoutePoint[],
  widthPx: number,
  scaleMeters: number
): number {
  const scale = metersPerPixel(widthPx, scaleMeters)
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const dx = (points[index].x - points[index - 1].x) * scale
    const dy = (points[index].y - points[index - 1].y) * scale
    total += Math.hypot(dx, dy)
  }
  return total
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters)) return '—'
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`
  return `${Math.round(meters)} m`
}
