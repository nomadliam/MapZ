import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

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

const api = {
  setWindowSize: (preset: SizePreset): Promise<{ width: number; height: number } | null> =>
    ipcRenderer.invoke('set-window-size', preset),
  resizeWindow: (
    width: number,
    height: number
  ): Promise<{ width: number; height: number } | null> =>
    ipcRenderer.invoke('resize-window', width, height),
  setOpacity: (value: number): Promise<void> => ipcRenderer.invoke('set-opacity', value),
  loadData: (): Promise<string | null> => ipcRenderer.invoke('load-data'),
  saveData: (jsonString: string): Promise<void> => ipcRenderer.invoke('save-data', jsonString),
  importMapImage: (): Promise<ImportedMap | null> => ipcRenderer.invoke('import-map-image'),
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('get-app-version'),
  checkForUpdates: (mirrorUrl?: string): Promise<void> =>
    ipcRenderer.invoke('check-for-updates', mirrorUrl),
  installUpdate: (): Promise<void> => ipcRenderer.invoke('install-update'),
  quitApp: (): Promise<void> => ipcRenderer.invoke('quit-app'),
  hideWindow: (): Promise<void> => ipcRenderer.invoke('hide-window'),
  setInteractiveMode: (interactive: boolean): Promise<void> =>
    ipcRenderer.invoke('set-interactive-mode', interactive),
  setIgnoreMouseEvents: (ignore: boolean, forward?: boolean): Promise<void> =>
    ipcRenderer.invoke('set-ignore-mouse-events', ignore, forward),
  onUpdateStatus: (callback: (payload: UpdateStatus) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, payload: UpdateStatus): void => {
      callback(payload)
    }
    ipcRenderer.on('update-status', listener)
    return () => {
      ipcRenderer.removeListener('update-status', listener)
    }
  },
  onInteractiveModeChanged: (callback: (interactive: boolean) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, interactive: boolean): void => {
      callback(interactive)
    }
    ipcRenderer.on('interactive-mode-changed', listener)
    return () => {
      ipcRenderer.removeListener('interactive-mode-changed', listener)
    }
  }
}

export type MapzApi = typeof api

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
