const { contextBridge, ipcRenderer } = require('electron');
const { marked } = require('marked');

marked.setOptions({ gfm: true, breaks: false });

contextBridge.exposeInMainWorld('api', {
  onOpenFile: (cb) => ipcRenderer.on('open-file', (_e, data) => cb(data)),
  pickFile: () => ipcRenderer.invoke('pick-file'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  parseMarkdown: (text) => marked.parse(text || ''),
});
