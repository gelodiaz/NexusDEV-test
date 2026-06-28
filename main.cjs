const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');
const fs = require('fs');
const os = require('os');
const child_process = require('child_process');
const { handleAskAi } = require('./src/ai-engine/orchestrator.cjs');

// Global store for pending AI action confirmations
global.pendingConfirmations = {};

// Global store for active terminal processes
global.activeProcesses = {};

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'NexusDEV',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#151515',
      symbolColor: '#e0e0e5',
      height: 35
    },
    backgroundColor: '#151515',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    }
  });

  win.removeMenu(); // Removes the "File, Edit, View" 80s menu bar

  if (isDev) {
    win.loadURL('http://localhost:5173');
    // win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  ipcMain.handle('get-os-folders', async () => {
    const homedir = os.homedir();
    const folders = [
      { name: 'Escritorio', path: path.join(homedir, 'Desktop'), icon: 'codicon-device-desktop' },
      { name: 'Descargas', path: path.join(homedir, 'Downloads'), icon: 'codicon-arrow-down' },
      { name: 'Documentos', path: path.join(homedir, 'Documents'), icon: 'codicon-folder-active' },
      { name: 'Imágenes', path: path.join(homedir, 'Pictures'), icon: 'codicon-file-media' },
      { name: homedir.split('\\').pop(), path: homedir, icon: 'codicon-account' }
    ];
    
    // Get real Windows drives with volume names
    const drives = [];
    try {
      const stdout = child_process.execSync('wmic logicaldisk get caption,volumename', { encoding: 'utf-8' });
      const lines = stdout.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      
      // Skip header line
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        // Matches things like "C:    OS" or just "D:"
        const match = line.match(/^([A-Z]:)\s*(.*)$/i);
        if (match) {
          const driveLetter = match[1];
          const volumeName = match[2].trim() || 'Disco Local';
          let icon = 'codicon-database';
          
          if (driveLetter === 'C:') {
            icon = 'codicon-window';
          } else if (volumeName.toLowerCase().includes('google drive')) {
            icon = 'codicon-server-environment';
          }
          
          drives.push({ 
            name: `${volumeName} (${driveLetter})`, 
            path: driveLetter + '\\', 
            icon: icon 
          });
        }
      }
    } catch(e) {
      console.error(e);
    }

    // Check for OneDrive
    const oneDrivePath = path.join(homedir, 'OneDrive');
    if (fs.existsSync(oneDrivePath)) {
      drives.push({
        name: 'OneDrive',
        path: oneDrivePath,
        icon: 'codicon-cloud'
      });
    }

    return { folders, drives };
  });
  ipcMain.handle('read-dir', async (event, dirPath) => {
    try {
      const items = fs.readdirSync(dirPath, { withFileTypes: true });
      return items.map(item => ({
        name: item.name,
        isDirectory: item.isDirectory(),
        path: path.join(dirPath, item.name)
      })).sort((a, b) => {
        if (a.isDirectory && !b.isDirectory) return -1;
        if (!a.isDirectory && b.isDirectory) return 1;
        return a.name.localeCompare(b.name);
      });
    } catch (error) {
      console.error("Error reading dir:", error);
      return [];
    }
  });

  ipcMain.handle('read-file', async (event, filePath) => {
    try {
      const ext = path.extname(filePath).toLowerCase();
      const imageExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg'];
      const stat = fs.statSync(filePath);
      const mtime = stat.mtimeMs;
      
      if (imageExts.includes(ext)) {
        const base64 = fs.readFileSync(filePath, 'base64');
        let mime = 'image/png';
        if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
        if (ext === '.gif') mime = 'image/gif';
        if (ext === '.webp') mime = 'image/webp';
        if (ext === '.ico') mime = 'image/x-icon';
        if (ext === '.svg') mime = 'image/svg+xml';
        
        return { isImage: true, data: `data:${mime};base64,${base64}`, mtime };
      }
      
      if (ext === '.pdf') {
        const base64 = fs.readFileSync(filePath, 'base64');
        return { isPdf: true, data: `data:application/pdf;base64,${base64}`, mtime };
      }
      
      return { isImage: false, data: fs.readFileSync(filePath, 'utf-8'), mtime };
    } catch (error) {
      return { error: true, data: `Error reading file: ${error.message}` };
    }
  });

  ipcMain.handle('show-confirm-dialog', async (event, options) => {
    const win = BrowserWindow.getFocusedWindow();
    const result = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: ['Cancelar', 'Sí, Mover'],
      defaultId: 1,
      cancelId: 0,
      title: options.title || 'Confirmación',
      message: options.message || '¿Estás seguro?',
      detail: options.detail || ''
    });
    return result.response === 1;
  });

  ipcMain.handle('move-file', async (event, src, dest) => {
    try {
      fs.renameSync(src, dest);
      return { success: true };
    } catch (error) {
      console.error("Error moving file:", error);
      return { error: true, message: error.message };
    }
  });

  ipcMain.handle('reveal-file', async (event, filePath) => {
    shell.showItemInFolder(filePath);
    return { success: true };
  });

  // Google OAuth Flow (System Browser)
  ipcMain.handle('google-login', async () => {
    return new Promise((resolve) => {
      // Abre el navegador por defecto (Chrome, Edge, etc.)
      shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?client_id=439387662168-iob81jn0i3b60lqigoqlgfip16e0kjaj.apps.googleusercontent.com&redirect_uri=http://localhost:5173&response_type=code&scope=email%20profile');
      
      // Simulamos que el token se recibe tras unos segundos (para propósitos del prototipo)
      // En una implementación real, levantaríamos un mini-servidor http local en un puerto
      // para capturar el redirect_uri y extraer el token de la URL.
      resolve({ success: true, token: 'simulated_oauth_token_123' });
    });
  });

  // ✅ FEATURE: Git Integration
  ipcMain.handle('get-git-status', async (event, dir) => {
    return new Promise((resolve) => {
      if (!dir) return resolve({ isRepo: false, branch: null, files: [] });
      
      child_process.exec('git status -s && git branch --show-current', { cwd: dir }, (error, stdout, stderr) => {
        if (error) {
          return resolve({ isRepo: false, branch: null, files: [] });
        }
        const lines = stdout.trim().split('\n');
        const branch = lines.pop(); 
        const files = lines.filter(l => l.trim()).map(line => {
          const status = line.substring(0, 2);
          const file = line.substring(3);
          return { status: status.trim() || status, path: file.replace(/^"|"$/g, '') };
        });
        resolve({ isRepo: true, branch, files });
      });
    });
  });

  ipcMain.handle('git-commit', async (event, dir, message) => {
    return new Promise((resolve) => {
      child_process.exec('git add . && git commit -m ' + JSON.stringify(message), { cwd: dir }, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, message: error.message || stderr });
        } else {
          resolve({ success: true, message: 'Commit exitoso' });
        }
      });
    });
  });

  ipcMain.handle('git-diff', async (event, dir, file) => {
    return new Promise((resolve) => {
      child_process.exec(`git diff HEAD -- "${file}"`, { cwd: dir }, (error, stdout, stderr) => {
        resolve({ diff: stdout || '' });
      });
    });
  });

  ipcMain.handle('git-show', async (event, dir, file) => {
    return new Promise((resolve) => {
      // Normalize path to forward slashes for git
      const gitPath = file.replace(/\\/g, '/');
      child_process.exec(`git show HEAD:"${gitPath}"`, { cwd: dir, encoding: 'utf-8' }, (error, stdout, stderr) => {
        if (error) resolve({ success: false, content: '' });
        else resolve({ success: true, content: stdout });
      });
    });
  });

  // ✅ FEATURE 1: Save file
  ipcMain.handle('write-file', async (event, filePath, content) => {
    try {
      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true };
    } catch (e) {
      return { success: false, message: e.message };
    }
  });

  // ✅ FEATURE 5: File Watcher
  const activeWatchers = {};
  ipcMain.handle('watch-file', async (event, filePath) => {
    try {
      if (activeWatchers[filePath]) {
        activeWatchers[filePath].close();
      }
      const win = BrowserWindow.getFocusedWindow();
      if (!win) return { success: false };
      let debounceTimer = null;
      activeWatchers[filePath] = fs.watch(filePath, (eventType) => {
        if (eventType === 'change') {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            try {
              const newContent = fs.readFileSync(filePath, 'utf-8');
              win.webContents.send('file-changed', filePath, newContent);
            } catch (e) {}
          }, 300);
        }
      });
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });

  ipcMain.handle('unwatch-file', async (event, filePath) => {
    if (activeWatchers[filePath]) {
      activeWatchers[filePath].close();
      delete activeWatchers[filePath];
    }
    return { success: true };
  });

  // ✅ FEATURE 2: Create file / folder, rename, delete
  ipcMain.handle('create-file', async (event, filePath) => {
    try {
      fs.writeFileSync(filePath, '', 'utf-8');
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });

  ipcMain.handle('create-folder', async (event, folderPath) => {
    try {
      fs.mkdirSync(folderPath, { recursive: true });
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });

  ipcMain.handle('rename-file', async (event, oldPath, newPath) => {
    try {
      fs.renameSync(oldPath, newPath);
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });

  ipcMain.handle('delete-file', async (event, filePath, isDirectory) => {
    try {
      if (isDirectory) {
        fs.rmSync(filePath, { recursive: true, force: true });
      } else {
        fs.unlinkSync(filePath);
      }
      return { success: true };
    } catch (e) { return { success: false, message: e.message }; }
  });

  // ✅ FEATURE 3: Global search in files content
  ipcMain.handle('search-in-files', async (event, searchPath, query) => {
    try {
      const results = [];
      const MAX_RESULTS = 50;
      const SKIP = new Set(['node_modules', '.git', 'dist', '.next', '__pycache__', '.cache']);
      const searchRecursive = (dir, depth) => {
        if (results.length >= MAX_RESULTS || depth > 8) return;
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const entry of entries) {
          if (results.length >= MAX_RESULTS) break;
          if (SKIP.has(entry.name)) continue;
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            searchRecursive(fullPath, depth + 1);
          } else {
            try {
              const ext = path.extname(entry.name).toLowerCase();
              const skipExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.pdf', '.exe', '.dll', '.zip'];
              if (skipExts.includes(ext)) continue;
              const text = fs.readFileSync(fullPath, 'utf-8');
              const lines = text.split('\n');
              for (let i = 0; i < lines.length; i++) {
                if (lines[i].toLowerCase().includes(query.toLowerCase())) {
                  results.push({ file: fullPath, name: entry.name, line: i + 1, text: lines[i].trim() });
                  if (results.length >= MAX_RESULTS) break;
                }
              }
            } catch {}
          }
        }
      };
      searchRecursive(searchPath, 0);
      return results;
    } catch (e) { return []; }
  });

  // Fixed search-files-in-folder (by name)
  ipcMain.handle('search-files-in-folder', async (event, folderPath, query) => {
    try {
      const results = [];
      const MAX_RESULTS = 30;
      const SKIP = new Set(['node_modules', '.git', 'dist', '.next', '__pycache__', '.cache', '$Recycle.Bin', 'System Volume Information', 'Windows', 'Program Files', 'Program Files (x86)']);
      const searchRecursive = (dir, depth) => {
        if (results.length >= MAX_RESULTS || depth > 6) return;
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const entry of entries) {
          if (results.length >= MAX_RESULTS) break;
          if (SKIP.has(entry.name)) continue;
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            searchRecursive(fullPath, depth + 1);
          } else if (entry.name.toLowerCase().includes(query.toLowerCase())) {
            results.push({ name: entry.name, path: fullPath, isDirectory: false });
          }
        }
      };
      searchRecursive(folderPath, 0);
      return results;
    } catch (e) { return []; }
  });

  ipcMain.handle('get-workspace', async () => {
    return process.cwd();
  });

  ipcMain.handle('ask-ai', async (event, prompt, config, history = []) => {
    try {
      const result = await handleAskAi(prompt, config, history, (chunk) => {
        const win = BrowserWindow.getFocusedWindow();
        if (win) {
          if (typeof chunk === 'object' && chunk.type === 'content') {
            win.webContents.send('ai-stream-chunk', chunk.content);
          } else if (typeof chunk === 'string') {
            win.webContents.send('ai-stream-chunk', chunk);
          }
        }
      });
      return { success: true, text: result };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle('ai-confirmation-response', (event, id, approved) => {
    if (global.pendingConfirmations[id]) {
      global.pendingConfirmations[id](approved);
      delete global.pendingConfirmations[id];
    }
  });

  ipcMain.handle('undo-file-write', async (event, filePath, oldContent) => {
    try {
      if (oldContent === '') {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } else {
        fs.writeFileSync(filePath, oldContent, 'utf-8');
      }
      return { success: true };
    } catch (e) {
      return { success: false, message: e.message };
    }
  });

  ipcMain.handle('search-files', async (event, query) => {
    try {
      if (!currentWorkspace) return [];
      const results = [];
      const MAX_RESULTS = 20;
      
      const searchRecursive = (dir) => {
        if (results.length >= MAX_RESULTS) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          if (results.length >= MAX_RESULTS) break;
          
          if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
          
          const fullPath = path.join(dir, entry.name);
          
          if (entry.isDirectory()) {
            searchRecursive(fullPath);
          } else {
            if (entry.name.toLowerCase().includes(query.toLowerCase())) {
              results.push({ name: entry.name, path: fullPath, type: 'file' });
            }
          }
        }
      };
      
      searchRecursive(currentWorkspace);
      return results;
    } catch (e) {
      console.error('Error in search-files:', e);
      return [];
    }
  });

  ipcMain.handle('spawn-process', (event, id, command, args, cwd) => {
    try {
      if (global.activeProcesses[id]) {
        return { success: false, message: 'Process with this ID already exists' };
      }
      
      const isWin = os.platform() === 'win32';
      const shell = isWin ? true : undefined;
      
      const child = child_process.spawn(command, args, { cwd: cwd || currentWorkspace, shell });
      global.activeProcesses[id] = child;
      
      child.stdout.on('data', (data) => {
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
        if (win) {
          win.webContents.send('process-output', id, data.toString());
        }
      });
      
      child.stderr.on('data', (data) => {
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
        if (win) {
          win.webContents.send('process-output', id, data.toString());
        }
      });
      
      child.on('close', (code) => {
        delete global.activeProcesses[id];
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
        if (win) {
          win.webContents.send('process-exit', id, code);
        }
      });
      
      child.on('error', (err) => {
        const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
        if (win) {
          win.webContents.send('process-output', id, `\x1b[31mError: ${err.message}\x1b[0m\n`);
        }
      });
      
      return { success: true };
    } catch (e) {
      return { success: false, message: e.message };
    }
  });

  ipcMain.handle('kill-process', (event, id) => {
    if (global.activeProcesses[id]) {
      const isWin = os.platform() === 'win32';
      if (isWin) {
        child_process.exec(`taskkill /pid ${global.activeProcesses[id].pid} /T /F`);
      } else {
        global.activeProcesses[id].kill('SIGKILL');
      }
      delete global.activeProcesses[id];
      return { success: true };
    }
    return { success: false, message: 'Process not found' };
  });

  ipcMain.handle('send-process-input', (event, id, input) => {
    if (global.activeProcesses[id]) {
      global.activeProcesses[id].stdin.write(input + '\n');
      return { success: true };
    }
    return { success: false, message: 'Process not found' };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Kill all active processes
  Object.values(global.activeProcesses).forEach(child => {
    try {
      const isWin = os.platform() === 'win32';
      if (isWin) {
        child_process.exec(`taskkill /pid ${child.pid} /T /F`);
      } else {
        child.kill('SIGKILL');
      }
    } catch(e) {}
  });
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
