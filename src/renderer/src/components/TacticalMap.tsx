import { useEffect, useState } from 'react'
import {
  CircleMarker,
  ImageOverlay,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet'
import L from 'leaflet'
import { Eraser, Hand, MapPin, Route } from 'lucide-react'
import type { MapFocus, Pin, PinKind, Profile, ToolMode } from '../types'
import { formatDistance, routeLengthMeters } from '../lib/geo'
import { PIN_STYLES, pinDivIcon } from '../lib/pinIcons'

interface TacticalMapProps {
  profile: Profile
  tool: ToolMode
  pinKind: PinKind
  customColor: string
  interactive: boolean
  focus: MapFocus | null
  onTool: (tool: ToolMode) => void
  onPinKind: (kind: PinKind) => void
  onCustomColor: (color: string) => void
  onAddPin: (x: number, y: number) => void
  onAddRoutePoint: (x: number, y: number) => void
  onRenamePin: (id: string, label: string) => void
  onDeletePin: (id: string) => void
  onClearRoute: () => void
}

const KINDS = Object.keys(PIN_STYLES) as PinKind[]

export function TacticalMap({
  profile,
  tool,
  pinKind,
  customColor,
  interactive,
  focus,
  onTool,
  onPinKind,
  onCustomColor,
  onAddPin,
  onAddRoutePoint,
  onRenamePin,
  onDeletePin,
  onClearRoute
}: TacticalMapProps): React.JSX.Element {
  const ready = Boolean(profile.mapImageUrl && profile.mapWidthPx && profile.mapHeightPx)
  const distance =
    ready && profile.route.length >= 2
      ? formatDistance(
          routeLengthMeters(profile.route, profile.mapWidthPx ?? 1, profile.mapScaleMeters)
        )
      : null

  return (
    <section className="relative z-0 h-full min-h-0 w-full min-w-0 overflow-hidden bg-slate-950">
      {ready && profile.mapImageUrl && profile.mapWidthPx && profile.mapHeightPx ? (
        <MapContainer
          key={profile.mapImageUrl}
          crs={L.CRS.Simple}
          center={[profile.mapHeightPx / 2, profile.mapWidthPx / 2]}
          zoom={0}
          minZoom={-10}
          maxZoom={4}
          zoomSnap={0.25}
          zoomDelta={0.5}
          zoomControl={false}
          attributionControl={false}
          doubleClickZoom={false}
          boxZoom={false}
          keyboard={interactive}
          dragging={interactive}
          scrollWheelZoom={interactive}
          className="h-full w-full"
        >
          <ImageOverlay
            url={profile.mapImageUrl}
            bounds={[
              [0, 0],
              [profile.mapHeightPx, profile.mapWidthPx]
            ]}
          />
          <FitImage width={profile.mapWidthPx} height={profile.mapHeightPx} />
          <WatchSize />
          <MapClickCatcher
            enabled={interactive}
            tool={tool}
            onPin={onAddPin}
            onRoute={onAddRoutePoint}
          />
          <FocusController focus={focus} />
          {profile.route.length > 0 && (
            <Polyline
              positions={profile.route.map((point) => [point.y, point.x])}
              pathOptions={{ color: '#38bdf8', weight: 3, opacity: 0.9 }}
            />
          )}
          {profile.route.map((point, index) => (
            <CircleMarker
              key={`${index}-${point.x}-${point.y}`}
              center={[point.y, point.x]}
              radius={4}
              interactive={false}
              pathOptions={{ color: '#e0f2fe', weight: 1, fillColor: '#0284c7', fillOpacity: 1 }}
            />
          ))}
          {profile.pins.map((pin) => (
            <Marker
              key={pin.id}
              position={[pin.y, pin.x]}
              icon={pinDivIcon(pin.kind, pin.color)}
              interactive={interactive}
              eventHandlers={{
                click: (event) => {
                  event.originalEvent.stopPropagation()
                  event.originalEvent.preventDefault()
                }
              }}
            >
              <Tooltip
                permanent={!interactive}
                direction="top"
                offset={[0, -14]}
                className="mapz-tip"
              >
                {pin.label}
              </Tooltip>
              {interactive && (
                <Popup>
                  <PinEditor pin={pin} onRename={onRenamePin} onDelete={onDeletePin} />
                </Popup>
              )}
            </Marker>
          ))}
        </MapContainer>
      ) : (
        <MapPlaceholder />
      )}

      {interactive && (
        <div className="absolute top-2 left-2 z-[1000] flex max-w-[calc(100%-1rem)] flex-col gap-1">
          <div className="flex flex-wrap gap-1 rounded-lg border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg">
            <ToolButton active={tool === 'pan'} onClick={() => onTool('pan')} label="Pan / Select">
              <Hand size={13} />
            </ToolButton>
            <ToolButton
              active={tool === 'pin'}
              disabled={!ready}
              onClick={() => onTool('pin')}
              label="Drop Pin"
            >
              <MapPin size={13} />
            </ToolButton>
            <ToolButton
              active={tool === 'route'}
              disabled={!ready}
              onClick={() => onTool('route')}
              label="Draw Route"
            >
              <Route size={13} />
            </ToolButton>
            <ToolButton
              disabled={profile.route.length === 0}
              onClick={onClearRoute}
              label="Clear Route"
            >
              <Eraser size={13} />
            </ToolButton>
          </div>
          {tool === 'pin' && ready && (
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg">
              {KINDS.map((kind) => {
                const style = PIN_STYLES[kind]
                const Icon = style.icon
                const selected = pinKind === kind
                return (
                  <button
                    key={kind}
                    type="button"
                    title={style.label}
                    onClick={() => onPinKind(kind)}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] ${
                      selected ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon size={12} color={style.color} />
                    {style.label}
                  </button>
                )
              })}
              {pinKind === 'custom' && (
                <input
                  type="color"
                  aria-label="Custom pin color"
                  value={customColor}
                  onChange={(event) => onCustomColor(event.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border border-slate-700 bg-transparent"
                />
              )}
            </div>
          )}
        </div>
      )}

      {profile.route.length > 0 && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] rounded-md border border-sky-500/40 bg-slate-950/90 px-2 py-1 text-[11px] text-sky-100">
          {distance
            ? `Route ${distance}`
            : profile.route.length === 1
              ? 'Route · click to add the next point'
              : `Route · ${profile.route.length} points`}
        </div>
      )}
    </section>
  )
}

function MapPlaceholder(): React.JSX.Element {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <pattern id="mapz-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(56,189,248,0.16)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#mapz-grid)" />
        <line x1="50%" y1="8%" x2="50%" y2="92%" stroke="rgba(125,211,252,0.25)" strokeWidth="1" />
        <line x1="8%" y1="50%" x2="92%" y2="50%" stroke="rgba(125,211,252,0.25)" strokeWidth="1" />
        <circle
          cx="50%"
          cy="50%"
          r="18"
          fill="none"
          stroke="rgba(56,189,248,0.7)"
          strokeWidth="1.5"
        />
      </svg>
      <div className="relative max-w-[220px] px-3 text-center">
        <p className="text-xs font-medium text-slate-100">No map loaded</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Click Load Map to import a DayZ, Tarkov, Rust, or any other game map.
        </p>
      </div>
    </div>
  )
}

function ToolButton({
  active = false,
  disabled = false,
  onClick,
  label,
  children
}: {
  active?: boolean
  disabled?: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] disabled:opacity-40 ${
        active ? 'bg-sky-500/20 text-sky-100' : 'text-slate-300 hover:bg-slate-800'
      }`}
    >
      {children}
      {label}
    </button>
  )
}

function PinEditor({
  pin,
  onRename,
  onDelete
}: {
  pin: Pin
  onRename: (id: string, label: string) => void
  onDelete: (id: string) => void
}): React.JSX.Element {
  const [label, setLabel] = useState(pin.label)
  return (
    <div
      className="min-w-[150px]"
      onMouseDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="mb-1 text-[10px] uppercase tracking-wide text-slate-400">
        {PIN_STYLES[pin.kind].label}
      </div>
      <input
        value={label}
        onChange={(event) => {
          setLabel(event.target.value)
          onRename(pin.id, event.target.value)
        }}
        className="w-full rounded border border-slate-600 bg-slate-950 px-1.5 py-1 text-xs text-slate-100 outline-none"
      />
      <button
        type="button"
        onClick={() => onDelete(pin.id)}
        className="mt-1.5 text-[11px] text-red-300 hover:text-red-200"
      >
        Delete pin
      </button>
    </div>
  )
}

function MapClickCatcher({
  enabled,
  tool,
  onPin,
  onRoute
}: {
  enabled: boolean
  tool: ToolMode
  onPin: (x: number, y: number) => void
  onRoute: (x: number, y: number) => void
}): null {
  useMapEvents({
    click(event) {
      if (!enabled) return
      if (tool === 'pin') onPin(event.latlng.lng, event.latlng.lat)
      if (tool === 'route') onRoute(event.latlng.lng, event.latlng.lat)
    }
  })
  return null
}

function FitImage({ width, height }: { width: number; height: number }): null {
  const map = useMap()
  useEffect(() => {
    const fit = (): void => {
      map.invalidateSize()
      map.fitBounds(
        [
          [0, 0],
          [height, width]
        ],
        { padding: [12, 12], animate: false }
      )
    }
    fit()
    const timer = window.setTimeout(fit, 80)
    return () => window.clearTimeout(timer)
  }, [map, width, height])
  return null
}

function WatchSize(): null {
  const map = useMap()
  useEffect(() => {
    const container = map.getContainer()
    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [map])
  return null
}

function FocusController({ focus }: { focus: MapFocus | null }): null {
  const map = useMap()
  useEffect(() => {
    if (!focus) return
    map.panTo([focus.y, focus.x])
  }, [focus, map])
  return null
}
