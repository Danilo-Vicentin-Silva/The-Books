/// <reference types="vite/client" />

export interface ArcaBackupFileEntry {
  name: string
  sizeKb: number
  modifiedAt: number
}

export interface ArcaStatusResult {
  folderPath: string
  lastBackupAt: number | null
  backupCount: number
  files: ArcaBackupFileEntry[]
}

export interface ArcaChooseFolderResult {
  canceled: boolean
  folderPath: string
}

export interface ArcaWriteBackupResult {
  filePath: string
  fileName: string
  timestamp: number
  backupCount: number
}

export interface ArcaReadBackupResult {
  canceled: boolean
  content?: string
  fileName?: string
}

export interface TheBooksDesktopBridge {
  isElectron: boolean
  platform: string
  getArcaStatus: () => Promise<ArcaStatusResult>
  chooseArcaFolder: () => Promise<ArcaChooseFolderResult>
  openArcaFolder: () => Promise<boolean>
  writeArcaBackup: (jsonText: string, maxKeep: number) => Promise<ArcaWriteBackupResult>
  readArcaBackup: (fileName?: string) => Promise<ArcaReadBackupResult>
}

declare global {
  interface Window {
    thebooksDesktop?: TheBooksDesktopBridge
  }
}
