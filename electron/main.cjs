const fs = require('node:fs/promises')
const path = require('node:path')
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron')

const BACKUP_PREFIX = 'thebooks-arca-'
const BACKUP_EXT = '.json'

function getConfigPath() {
  return path.join(app.getPath('userData'), 'arca-config.json')
}

function getDefaultFolder() {
  return path.join(app.getPath('documents'), 'TheBooks Studio Backups')
}

async function readArcaConfig() {
  try {
    const raw = await fs.readFile(getConfigPath(), 'utf-8')
    const parsed = JSON.parse(raw)
    return {
      folderPath:
        typeof parsed.folderPath === 'string' && parsed.folderPath.trim()
          ? parsed.folderPath
          : getDefaultFolder(),
      lastBackupAt:
        typeof parsed.lastBackupAt === 'number' ? parsed.lastBackupAt : null,
    }
  } catch {
    return {
      folderPath: getDefaultFolder(),
      lastBackupAt: null,
    }
  }
}

async function writeArcaConfig(config) {
  await fs.mkdir(app.getPath('userData'), { recursive: true })
  await fs.writeFile(getConfigPath(), JSON.stringify(config, null, 2), 'utf-8')
}

async function listBackupFiles(folderPath) {
  await fs.mkdir(folderPath, { recursive: true })
  const entries = await fs.readdir(folderPath, { withFileTypes: true })
  const list = []
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!entry.name.startsWith(BACKUP_PREFIX) || !entry.name.endsWith(BACKUP_EXT)) {
      continue
    }
    try {
      const stat = await fs.stat(path.join(folderPath, entry.name))
      list.push({
        name: entry.name,
        sizeKb: Math.max(1, Math.round(stat.size / 1024)),
        modifiedAt: stat.mtimeMs,
      })
    } catch {
      // Ignora arquivo removido simultaneamente.
    }
  }
  list.sort((a, b) => b.modifiedAt - a.modifiedAt)
  return list
}

function formatBackupFilename(date) {
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('')
  return `${BACKUP_PREFIX}${stamp}${BACKUP_EXT}`
}

function registerArcaIpc() {
  ipcMain.handle('arca:get-status', async () => {
    const config = await readArcaConfig()
    const files = await listBackupFiles(config.folderPath)
    return {
      folderPath: config.folderPath,
      lastBackupAt: config.lastBackupAt ?? (files[0] ? files[0].modifiedAt : null),
      backupCount: files.length,
      files: files.slice(0, 10),
    }
  })

  ipcMain.handle('arca:choose-folder', async () => {
    const config = await readArcaConfig()
    const result = await dialog.showOpenDialog({
      title: 'Escolha a pasta da Arca (ex.: Google Drive ou OneDrive)',
      defaultPath: config.folderPath,
      properties: ['openDirectory', 'createDirectory'],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, folderPath: config.folderPath }
    }
    const nextFolder = result.filePaths[0]
    await fs.mkdir(nextFolder, { recursive: true })
    await writeArcaConfig({ ...config, folderPath: nextFolder })
    return { canceled: false, folderPath: nextFolder }
  })

  ipcMain.handle('arca:open-folder', async () => {
    const config = await readArcaConfig()
    await fs.mkdir(config.folderPath, { recursive: true })
    const err = await shell.openPath(config.folderPath)
    return err === ''
  })

  ipcMain.handle('arca:write-backup', async (_event, jsonText, maxKeep) => {
    const config = await readArcaConfig()
    await fs.mkdir(config.folderPath, { recursive: true })
    const now = new Date()
    const fileName = formatBackupFilename(now)
    const filePath = path.join(config.folderPath, fileName)
    await fs.writeFile(filePath, String(jsonText || ''), 'utf-8')

    const limit = Math.max(1, Math.min(50, Number(maxKeep) || 8))
    const files = await listBackupFiles(config.folderPath)
    if (files.length > limit) {
      const toRemove = files.slice(limit)
      for (const old of toRemove) {
        const safeName = path.basename(old.name)
        await fs.unlink(path.join(config.folderPath, safeName)).catch(() => {})
      }
    }

    const updatedFiles = await listBackupFiles(config.folderPath)
    const timestamp = now.getTime()
    await writeArcaConfig({ ...config, lastBackupAt: timestamp })

    return {
      filePath,
      fileName,
      timestamp,
      backupCount: updatedFiles.length,
    }
  })

  ipcMain.handle('arca:read-backup', async (_event, requestedName) => {
    const config = await readArcaConfig()
    if (typeof requestedName === 'string' && requestedName.trim()) {
      const safeName = path.basename(requestedName)
      const fullPath = path.join(config.folderPath, safeName)
      const content = await fs.readFile(fullPath, 'utf-8')
      return { canceled: false, content, fileName: safeName }
    }

    const result = await dialog.showOpenDialog({
      title: 'Restaurar backup da Arca',
      defaultPath: config.folderPath,
      properties: ['openFile'],
      filters: [{ name: 'Backup TheBooks (JSON)', extensions: ['json'] }],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true }
    }
    const chosen = result.filePaths[0]
    const content = await fs.readFile(chosen, 'utf-8')
    return { canceled: false, content, fileName: path.basename(chosen) }
  })
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'TheBooks Studio',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) {
    void win.loadURL(devServerUrl)
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  registerArcaIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
