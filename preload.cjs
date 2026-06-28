const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  sendMessage: (msg) => ipcRenderer.send('message', msg),
  getOsFolders: () => ipcRenderer.invoke('get-os-folders'),
  readDir: (path) => ipcRenderer.invoke('read-dir', path),
  readFile: (path) => ipcRenderer.invoke('read-file', path),
  showConfirmDialog: (options) => ipcRenderer.invoke('show-confirm-dialog', options),
  moveFile: (src, dest) => ipcRenderer.invoke('move-file', src, dest),
  getWorkspace: () => ipcRenderer.invoke('get-workspace'),
  getGitStatus: (dir) => ipcRenderer.invoke('get-git-status', dir),
  gitCommit: (dir, msg) => ipcRenderer.invoke('git-commit', dir, msg),
  gitDiff: (dir, file) => ipcRenderer.invoke('git-diff', dir, file),
  gitShow: (dir, file) => ipcRenderer.invoke('git-show', dir, file),
  askAi: (prompt, config, history) => ipcRenderer.invoke('ask-ai', prompt, config, history),
  undoFileWrite: (path, content) => ipcRenderer.invoke('undo-file-write', path, content),
  searchFiles: (query) => ipcRenderer.invoke('search-files', query),
  searchFilesInFolder: (folderPath, query) => ipcRenderer.invoke('search-files-in-folder', folderPath, query),
  searchInFiles: (searchPath, query) => ipcRenderer.invoke('search-in-files', searchPath, query),

  // File operations
  writeFile: (filePath, content) => ipcRenderer.invoke('write-file', filePath, content),
  createFile: (filePath) => ipcRenderer.invoke('create-file', filePath),
  createFolder: (folderPath) => ipcRenderer.invoke('create-folder', folderPath),
  renameFile: (oldPath, newPath) => ipcRenderer.invoke('rename-file', oldPath, newPath),
  deleteFile: (filePath, isDirectory) => ipcRenderer.invoke('delete-file', filePath, isDirectory),
  
  // Terminal / Processes
  spawnProcess: (id, command, args, cwd) => ipcRenderer.invoke('spawn-process', id, command, args, cwd),
  killProcess: (id) => ipcRenderer.invoke('kill-process', id),
  sendProcessInput: (id, input) => ipcRenderer.invoke('send-process-input', id, input),
  onProcessOutput: (callback) => ipcRenderer.on('process-output', (_event, id, data) => callback(id, data)),
  onProcessExit: (callback) => ipcRenderer.on('process-exit', (_event, id, code) => callback(id, code)),

  onAiConfirmationRequest: (callback) => ipcRenderer.on('ai-confirmation-request', (_event, request) => callback(request)),
  sendAiConfirmationResponse: (id, approved) => ipcRenderer.invoke('ai-confirmation-response', id, approved),
  onAiStreamChunk: (callback) => ipcRenderer.on('ai-stream-chunk', (_event, chunk) => callback(chunk)),

  // File watcher
  watchFile: (filePath) => ipcRenderer.invoke('watch-file', filePath),
  unwatchFile: (filePath) => ipcRenderer.invoke('unwatch-file', filePath),
  onFileChanged: (callback) => ipcRenderer.on('file-changed', (_event, filePath, content) => callback(filePath, content)),

  // Auth
  googleLogin: () => ipcRenderer.invoke('google-login'),
});
