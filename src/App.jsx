import React, { useState, useEffect } from 'react';
import { Panel, Group, Separator } from 'react-resizable-panels';
import LeftRail from './components/LeftRail';
import FileExplorer from './components/FileExplorer';
import CodeEditor from './components/CodeEditor';
import ChatPane from './components/ChatPane';
import GitPanel from './components/GitPanel';
import AIGuidePanel from './components/AIGuidePanel';
import StatusBar from './components/StatusBar';
import TerminalPanel from './components/TerminalPanel';
import SettingsView from './components/SettingsView';
import SearchPanel from './components/SearchPanel';
import ToastContainer from './components/Toast';
import CommandPalette from './components/CommandPalette';
import './index.css';

const TitleBar = ({ onOpenSettings, isSettingsOpen, onCloseSettings, onToggleLeftPanel, onToggleRightPanel, onToggleSearch }) => (
  <div style={{
    height: '35px',
    backgroundColor: 'var(--bg-primary)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 16px',
    fontSize: '12px',
    color: 'var(--text-secondary)',
    WebkitAppRegion: 'drag',
    borderBottom: '1px solid var(--border-color)',
    userSelect: 'none'
  }}>
    <div style={{ display: 'flex', gap: '16px', WebkitAppRegion: 'no-drag' }}>
      <span style={{ cursor: 'pointer' }}>Archivo</span>
      <span style={{ cursor: 'pointer' }}>Editar</span>
      <span style={{ cursor: 'pointer' }}>Selección</span>
      <span style={{ cursor: 'pointer' }}>Ver</span>
      <span style={{ cursor: 'pointer' }} onClick={() => document.dispatchEvent(new CustomEvent('toggle-terminal'))}>Terminal</span>
    </div>
    <div style={{ flex: 1, textAlign: 'center', color: 'var(--text-primary)', fontWeight: 500 }}>
      ai-editor
    </div>
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      gap: '12px', 
      WebkitAppRegion: 'no-drag',
      marginRight: '16px' 
    }}>
      <i className="codicon codicon-layout-sidebar-left" style={{ cursor: 'pointer', fontSize: '14px' }} title="Alternar Explorador (Ctrl+B)" 
         onClick={onToggleLeftPanel}
         onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = ''} />
      <i className="codicon codicon-layout-sidebar-right" style={{ cursor: 'pointer', fontSize: '14px' }} title="Alternar Panel de IA"
         onClick={onToggleRightPanel}
         onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = ''} />
      
      <div style={{ width: '1px', height: '14px', backgroundColor: 'var(--border-color)', margin: '0 4px' }} />
      
      <i className="codicon codicon-search" style={{ cursor: 'pointer', fontSize: '14px' }} title="Buscar en todo (Ctrl+Shift+F)"
         onClick={onToggleSearch}
         onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = ''} />
      <i className="codicon codicon-terminal" style={{ cursor: 'pointer', fontSize: '14px' }} title="Terminal (Ctrl+`)"
         onClick={() => document.dispatchEvent(new CustomEvent('toggle-terminal'))}
         onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = ''} />
      <i className="codicon codicon-settings-gear" style={{ cursor: 'pointer', fontSize: '14px', color: isSettingsOpen ? 'var(--accent-color)' : 'inherit' }} title="Configuración"
         onClick={isSettingsOpen ? onCloseSettings : onOpenSettings}
         onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = isSettingsOpen ? 'var(--accent-color)' : ''} />
      
      <div style={{ position: 'relative', cursor: 'pointer' }}
           onClick={() => document.dispatchEvent(new CustomEvent('open-command-palette'))}
           onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = ''}>
        <i className="codicon codicon-extensions" style={{ fontSize: '14px' }} />
        <div style={{
          position: 'absolute',
          top: '-6px',
          right: '-8px',
          backgroundColor: 'var(--accent-color)',
          color: '#151515',
          fontSize: '9px',
          fontWeight: '900',
          padding: '1px 4px',
          borderRadius: '10px'
        }}>1</div>
      </div>
    </div>
    <div style={{ width: '140px', WebkitAppRegion: 'no-drag' }} />
  </div>
);

const ResizeHandle = () => (
  <Separator className="resize-handle" />
);

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('editor_theme') || 'theme-aldebaran');
  const [openedFiles, setOpenedFiles] = useState(() => {
    try { return JSON.parse(localStorage.getItem('open_tabs') || '[]'); } catch { return []; }
  });
  const [activeFile, setActiveFile] = useState(() => {
    try { return JSON.parse(localStorage.getItem('active_tab') || 'null'); } catch { return null; }
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeView, setActiveView] = useState('explorer');
  const [workspacePath, setWorkspacePath] = useState('');
  const [gitStatus, setGitStatus] = useState({ isRepo: false, branch: null, files: [] });
  const [showTerminal, setShowTerminal] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [editorSettings, setEditorSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('editor_settings');
      if (saved) return JSON.parse(saved);
    } catch(e) {}
    return { fontSize: 14, fontFamily: '"Roboto Mono", Consolas, "Courier New", monospace', tabSize: 2 };
  });

  const handleEditorSettingsChange = (newSettings) => {
    setEditorSettings(newSettings);
    localStorage.setItem('editor_settings', JSON.stringify(newSettings));
  };

  // Persist open tabs whenever they change
  useEffect(() => {
    localStorage.setItem('open_tabs', JSON.stringify(openedFiles));
  }, [openedFiles]);

  useEffect(() => {
    localStorage.setItem('active_tab', JSON.stringify(activeFile));
  }, [activeFile]);

  useEffect(() => {
    localStorage.setItem('editor_theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleToggleTerminal = () => setShowTerminal(prev => !prev);
    const handleOpenPalette = () => setShowPalette(true);
    const handleSetView = (e) => setActiveView(e.detail);
    const handleOpenSettings = () => setIsSettingsOpen(true);
    const handleOpenFileFromGit = (e) => handleOpenFile(e.detail);
    
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'p' && !e.shiftKey) {
        e.preventDefault();
        setShowPalette(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        setShowPalette(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        setShowLeftPanel(prev => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        setActiveView('search');
        setShowLeftPanel(true);
      }
    };
    
    document.addEventListener('toggle-terminal', handleToggleTerminal);
    document.addEventListener('open-settings', handleOpenSettings);
    document.addEventListener('set-view', handleSetView);
    document.addEventListener('open-file-from-git', handleOpenFileFromGit);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('toggle-terminal', handleToggleTerminal);
      document.removeEventListener('open-settings', handleOpenSettings);
      document.removeEventListener('set-view', handleSetView);
      document.removeEventListener('open-file-from-git', handleOpenFileFromGit);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openedFiles]); // Note: dependency added to access current openedFiles state in handleOpenFile

  useEffect(() => {
    const initWorkspace = async () => {
      if (window.electronAPI) {
        const wp = await window.electronAPI.getWorkspace();
        setWorkspacePath(wp);
        const gs = await window.electronAPI.getGitStatus(wp);
        setGitStatus(gs);
      }
    };
    initWorkspace();
  }, []);

  useEffect(() => {
    if (!workspacePath) return;
    const interval = setInterval(async () => {
      if (window.electronAPI) {
        const gs = await window.electronAPI.getGitStatus(workspacePath);
        setGitStatus(gs);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [workspacePath]);

  const toggleTheme = () => {
    if (theme === 'theme-aldebaran') setTheme('theme-fenix');
    else if (theme === 'theme-fenix') setTheme('theme-antigravity');
    else setTheme('theme-aldebaran');
  };

  const handleOpenFile = (file) => {
    // Check if it's already open by path AND isDiff status
    if (!openedFiles.find(f => f.path === file.path && f.isDiff === file.isDiff)) {
      setOpenedFiles([...openedFiles, file]);
    }
    setActiveFile(file);
  };

  const handleCloseFile = (path, e) => {
    e.stopPropagation();
    const newFiles = openedFiles.filter(f => f.path !== path);
    setOpenedFiles(newFiles);
    if (activeFile && activeFile.path === path) {
      setActiveFile(newFiles.length > 0 ? newFiles[newFiles.length - 1] : null);
    }
  };

  return (
    <div className={`flex-col ${theme}`} style={{ width: '100%', height: '100vh', backgroundColor: 'var(--bg-primary)' }}>
      <TitleBar 
        onOpenSettings={() => setIsSettingsOpen(true)} 
        isSettingsOpen={isSettingsOpen} 
        onCloseSettings={() => setIsSettingsOpen(false)}
        onToggleLeftPanel={() => setShowLeftPanel(prev => !prev)}
        onToggleRightPanel={() => setShowRightPanel(prev => !prev)}
        onToggleSearch={() => { setActiveView('search'); setShowLeftPanel(true); }}
      />
      <ToastContainer />
      <div className="flex" style={{ flex: 1, overflow: 'hidden' }}>
        <LeftRail onToggleTheme={toggleTheme} activeView={activeView} setActiveView={setActiveView} />
        {isSettingsOpen ? (
          <SettingsView 
            editorSettings={editorSettings} 
            onEditorSettingsChange={handleEditorSettingsChange} 
            onClose={() => setIsSettingsOpen(false)}
          />
        ) : (
          <Group direction="horizontal">
            {showLeftPanel && (
              <>
                <Panel defaultSize={20} minSize={10}>
                  {activeView === 'explorer' ? (
                    <FileExplorer onOpenFile={handleOpenFile} gitStatus={gitStatus} />
                  ) : activeView === 'search' ? (
                    <SearchPanel />
                  ) : activeView === 'git' ? (
                    <GitPanel gitStatus={gitStatus} workspacePath={workspacePath} />
                  ) : activeView === 'ai-guide' ? (
                    <AIGuidePanel />
                  ) : (
                    <div style={{ padding: '20px', color: 'var(--text-secondary)', fontSize: '12px' }}>
                      Vista {activeView} en construcción...
                    </div>
                  )}
                </Panel>
                <ResizeHandle />
              </>
            )}
            <Panel defaultSize={showLeftPanel ? (showRightPanel ? 55 : 80) : (showRightPanel ? 75 : 100)} minSize={30}>
              <CodeEditor 
                openedFiles={openedFiles} 
                activeFile={activeFile} 
                setActiveFile={setActiveFile}
                onCloseFile={handleCloseFile}
                editorSettings={editorSettings}
              />
            </Panel>
            {showRightPanel && (
              <>
                <ResizeHandle />
                <Panel defaultSize={25} minSize={15}>
                  <ChatPane />
                </Panel>
              </>
            )}
          </Group>
        )}
      </div>
      <TerminalPanel isVisible={showTerminal} onClose={() => setShowTerminal(false)} />
      <StatusBar activeFile={activeFile} gitStatus={gitStatus} />
      <CommandPalette
        isOpen={showPalette}
        onClose={() => setShowPalette(false)}
        onOpenFile={handleOpenFile}
        workspacePath={workspacePath}
      />
    </div>
  );
}

export default App;
