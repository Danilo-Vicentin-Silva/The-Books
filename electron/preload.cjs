const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('thebooksDesktop', {
  isElectron: true,
  platform: process.platform,
  getArcaStatus: () => ipcRenderer.invoke('arca:get-status'),
  chooseArcaFolder: () => ipcRenderer.invoke('arca:choose-folder'),
  openArcaFolder: () => ipcRenderer.invoke('arca:open-folder'),
  writeArcaBackup: (jsonText, maxKeep) =>
    ipcRenderer.invoke('arca:write-backup', jsonText, maxKeep),
  readArcaBackup: (fileName) => ipcRenderer.invoke('arca:read-backup', fileName),
})
