const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("autoGeM", {
  openBrowser: () => ipcRenderer.invoke("browser:open"),
  startSearch: input => ipcRenderer.invoke("search:start", input),
  continueCaptcha: kind => ipcRenderer.invoke("captcha:continue", kind),
  stopSearch: () => ipcRenderer.invoke("search:stop"),
  openResults: () => ipcRenderer.invoke("results:open"),
  onLog: callback => ipcRenderer.on("log", (_event, data) => callback(data)),
  onCaptcha: callback => ipcRenderer.on("captcha", (_event, data) => callback(data)),
  onFinished: callback => ipcRenderer.on("search:finished", (_event, data) => callback(data))
});
