const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nexus", {
  getStats: () => ipcRenderer.invoke("system:stats"),
  openApp: (target) => ipcRenderer.invoke("app:open", target),
  openDiscord: () => ipcRenderer.invoke("discord:open"),
  openMedia: (url) => ipcRenderer.invoke("media:open", url),
  notify: (message) => ipcRenderer.invoke("notification:show", message),
  exitFullscreen: () => ipcRenderer.invoke("window:exit-fullscreen"),
  getStartupSetting: () => ipcRenderer.invoke("startup:get"),
  setStartupSetting: (enabled) => ipcRenderer.invoke("startup:set", enabled),
  openSpotify: () => ipcRenderer.invoke("spotify:open"),
  connectSpotify: (clientId) => ipcRenderer.invoke("spotify:connect", clientId),
  getSpotifyToken: () => ipcRenderer.invoke("spotify:token"),
  disconnectSpotify: () => ipcRenderer.invoke("spotify:disconnect"),
  getVersion: () => ipcRenderer.invoke("app:version"),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  onUpdateStatus: (callback) => ipcRenderer.on("updates:status", (_event, status) => callback(status))
});
