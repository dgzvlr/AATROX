// ═══════════════════════════════════════════════════════════
//  AATROX — Preload (Context Bridge)
//  Exposes only safe, typed APIs to the renderer
// ═══════════════════════════════════════════════════════════
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aatrox', {

  // ── Window ─────────────────────────────────────────────
  close:    ()    => ipcRenderer.send('window:close'),
  minimize: ()    => ipcRenderer.send('window:minimize'),
  quit:     ()    => ipcRenderer.send('window:quit'),
  onShow:   (cb)  => ipcRenderer.on('window-show', cb),
  onHide:   (cb)  => ipcRenderer.on('window-hide', cb),

  // ── Config ─────────────────────────────────────────────
  getConfig:  ()    => ipcRenderer.invoke('config:get'),
  saveConfig: (cfg) => ipcRenderer.invoke('config:save', cfg),

  // ── Tools ──────────────────────────────────────────────
  tools: {
    shell:          (args) => ipcRenderer.invoke('tool:shell',         args),
    readFile:       (args) => ipcRenderer.invoke('tool:readFile',      args),
    writeFile:      (args) => ipcRenderer.invoke('tool:writeFile',     args),
    appendFile:     (args) => ipcRenderer.invoke('tool:appendFile',    args),
    deleteFile:     (args) => ipcRenderer.invoke('tool:deleteFile',    args),
    listDir:        (args) => ipcRenderer.invoke('tool:listDir',       args),
    moveFile:       (args) => ipcRenderer.invoke('tool:moveFile',      args),
    openApp:        (args) => ipcRenderer.invoke('tool:openApp',       args),
    openUrl:        (args) => ipcRenderer.invoke('tool:openUrl',       args),
    openFile:       (args) => ipcRenderer.invoke('tool:openFileDefault',args),
    getClipboard:   ()     => ipcRenderer.invoke('tool:getClipboard'),
    setClipboard:   (args) => ipcRenderer.invoke('tool:setClipboard',  args),
    screenshot:     ()     => ipcRenderer.invoke('tool:screenshot'),
    getEnvInfo:     ()     => ipcRenderer.invoke('tool:getEnvInfo'),
    fetchWeb:       (args) => ipcRenderer.invoke('tool:fetchWeb',      args),
    searchWeb:      (args) => ipcRenderer.invoke('tool:searchWeb',     args),
    confirm:        (args) => ipcRenderer.invoke('tool:confirm',       args),
  },
});
