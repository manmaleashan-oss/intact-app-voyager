const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("BHExamApp", {
  lock: () => ipcRenderer.send("bh-lock"),
  unlock: () => ipcRenderer.send("bh-unlock"),
  openUrl: u => ipcRenderer.send("bh-open", String(u)),
  controllerInfo: () => ipcRenderer.invoke("bh-controller-info"),
  exitWithGrant: grant => ipcRenderer.invoke("bh-exit-grant", String(grant)),
  desktop: true,
});
