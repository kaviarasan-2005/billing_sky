import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// ✅ Merge all custom APIs here
const api = {
  printReceipt: (html) => ipcRenderer.send("print-receipt", html),
  printBarcode: (tspl) => ipcRenderer.invoke("print-barcode", tspl)
}

if (process.contextIsolated) {
  try {
    // Electron toolkit API
    contextBridge.exposeInMainWorld('electron', electronAPI)

    // ✅ Your custom API (ONLY ONE OBJECT)
    contextBridge.exposeInMainWorld('electronAPI', api)

  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.electronAPI = api
}