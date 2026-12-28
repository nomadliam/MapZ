import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { BUILTIN_MAPS, type BuiltinMap } from '../lib/builtinMaps'

interface LoadMapDialogProps {
  mapImageUrl: string | null
  mapFileName: string | null
  mapScaleMeters: number
  onClose: () => void
  onApply: (next: {
    mapImageUrl: string | null
    mapFileName: string | null
    mapScaleMeters: number
    mapWidthPx: number | null
    mapHeightPx: number | null
  }) => void
}

export function LoadMapDialog({
  mapImageUrl,
  mapFileName,
  mapScaleMeters,
  onClose,
  onApply
}: LoadMapDialogProps): React.JSX.Element {
  const [url, setUrl] = useState(mapImageUrl)
  const [fileName, setFileName] = useState(mapFileName)
  const [scale, setScale] = useState(String(mapScaleMeters))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const initialBuiltin = BUILTIN_MAPS.find((map) => map.url === mapImageUrl) ?? null
  const [knownSize, setKnownSize] = useState<{ width: number; height: number } | null>(
    initialBuiltin ? { width: initialBuiltin.width, height: initialBuiltin.height } : null
  )

  const selectBuiltin = (map: BuiltinMap): void => {
    setUrl(map.url)
    setFileName(map.label)
    setScale(String(map.scaleMeters))
    setKnownSize({ width: map.width, height: map.height })
    setError(null)
  }

  const chooseImage = (): void => {
    setBusy(true)
    setError(null)
    void window.api
      .importMapImage()
      .then((imported) => {
        if (!imported) return
        setUrl(imported.url)
        setFileName(imported.fileName)
        setKnownSize(null)
      })
      .catch(() => {
        setError('Could not import that image.')
      })
      .finally(() => setBusy(false))
  }

  const apply = (): void => {
    const meters = Number(scale)
    if (!Number.isFinite(meters) || meters <= 0) {
      setError('Enter a map width greater than 0 meters.')
      return
    }
    if (knownSize && url) {
      onApply({
        mapImageUrl: url,
        mapFileName: fileName,
        mapScaleMeters: meters,
        mapWidthPx: knownSize.width,
        mapHeightPx: knownSize.height
      })
      return
    }
    if (!url) {
      onApply({
        mapImageUrl: null,
        mapFileName: null,
        mapScaleMeters: meters,
        mapWidthPx: null,
        mapHeightPx: null
      })
      return
    }
    const image = new Image()
    image.onload = (): void => {
      onApply({
        mapImageUrl: url,
        mapFileName: fileName,
        mapScaleMeters: meters,
        mapWidthPx: image.naturalWidth,
        mapHeightPx: image.naturalHeight
      })
    }
    image.onerror = (): void => {
      setError('The map image could not be read. Try importing it again.')
    }
    image.src = url
  }

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="no-drag w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
        <h2 className="text-sm font-semibold text-slate-100">Load map</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Chernarus topo and satellite are 15360 m wide, one pixel per meter. Topo is the default.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {BUILTIN_MAPS.map((map) => (
            <button
              key={map.id}
              type="button"
              onClick={() => selectBuiltin(map)}
              className={`rounded-md border px-2 py-1.5 text-left ${
                url === map.url
                  ? 'border-sky-500 bg-sky-500/10'
                  : 'border-slate-700 hover:border-slate-500'
              }`}
            >
              <span className="block text-[11px] text-slate-100">{map.label}</span>
              <span className="block text-[10px] text-slate-500">{map.detail}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={chooseImage}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-950 px-2 py-1.5 text-[11px] hover:border-sky-500 disabled:opacity-50"
          >
            <ImagePlus size={13} />
            {busy ? 'Opening…' : 'Choose image'}
          </button>
          <span className="truncate text-[11px] text-slate-400">
            {fileName ?? 'No image selected'}
          </span>
        </div>
        {url && !(knownSize && knownSize.width > 4096) && (
          <img
            src={url}
            alt="Map preview"
            className="mt-3 max-h-36 w-full rounded-md border border-slate-800 object-contain bg-slate-950"
          />
        )}
        <label
          className="mt-3 block text-[10px] uppercase tracking-wide text-slate-400"
          htmlFor="map-width"
        >
          Map width (meters)
        </label>
        <input
          id="map-width"
          type="number"
          min={1}
          value={scale}
          onChange={(event) => setScale(event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs outline-none focus:border-sky-500"
        />
        {error && <p className="mt-2 text-[11px] text-red-300">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            className="rounded-md bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
