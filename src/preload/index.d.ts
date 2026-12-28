import { ElectronAPI } from '@electron-toolkit/preload'

export type SizePreset = 'small' | 'medium' | 'large'

export interface ImportedMap {
  url: string
  fileName: string
}

export type UpdateStatus =
  | { status: 'checking' }
  | { status: 'available'; version: string }
  | { status: 'up-to-date' }
  | { status: 'downloading'; percent: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string }
  | { status: 'dev-mode' }

export interface MapzApi {
  setWindowSize: (preset: SizePreset) => Promise<{ width: number; height: number } | null>
  resizeWindow: (width: number, height: number) => Promise<{ width: number; height: number } | null>
  setOpacity: (value: number) => Promise<void>
  loadData: () => Promise<string | null>
  saveData: (jsonString: string) => Promise<void>
  importMapImage: () => Promise<ImportedMap | null>
  getAppVersion: () => Promise<string>
  checkForUpdates: (mirrorUrl?: string) => Promise<void>
  installUpdate: () => Promise<void>
  quitApp: () => Promise<void>
  hideWindow: () => Promise<void>
  setInteractiveMode: (interactive: boolean) => Promise<void>
  setIgnoreMouseEvents: (ignore: boolean, forward?: boolean) => Promise<void>
  onUpdateStatus: (callback: (payload: UpdateStatus) => void) => () => void
  onInteractiveModeChanged: (callback: (interactive: boolean) => void) => () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: MapzApi
  }
}
