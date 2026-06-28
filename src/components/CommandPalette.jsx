import React, { useState, useEffect, useRef, useCallback } from 'react';

const CommandPalette = ({ isOpen, onClose, onOpenFile, workspacePath }) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('files'); // 'files' | 'commands'
  const [results, setResults] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);

  const COMMANDS = [
    { id: 'go-to-line', label: 'Ir a línea...', icon: 'codicon-list-ordered', shortcut: 'Ctrl+G', description: 'Navegar a una línea específica', action: () => { onClose(); document.dispatchEvent(new CustomEvent('editor-command', { detail: 'gotoLine' })); } },
    { id: 'toggle-terminal', label: 'Alternar Terminal', icon: 'codicon-terminal', shortcut: 'Ctrl+`', description: 'Mostrar/ocultar panel de terminal', action: () => { onClose(); document.dispatchEvent(new CustomEvent('toggle-terminal')); } },
    { id: 'new-file', label: 'Nuevo archivo', icon: 'codicon-new-file', shortcut: '', description: 'Crear un archivo nuevo', action: () => { onClose(); } },
    { id: 'toggle-minimap', label: 'Alternar Minimap', icon: 'codicon-map', shortcut: '', description: 'Mostrar/ocultar el minimap del editor', action: () => { onClose(); document.dispatchEvent(new CustomEvent('editor-command', { detail: 'toggleMinimap' })); } },
    { id: 'settings', label: 'Abrir Configuración', icon: 'codicon-settings-gear', shortcut: 'Ctrl+,', description: 'Abrir el panel de configuración', action: () => { onClose(); document.dispatchEvent(new CustomEvent('open-settings')); } },
    { id: 'search-files', label: 'Buscar en archivos', icon: 'codicon-search', shortcut: 'Ctrl+Shift+F', description: 'Búsqueda global en el proyecto', action: () => { onClose(); document.dispatchEvent(new CustomEvent('set-view', { detail: 'search' })); } },
    { id: 'git-panel', label: 'Abrir panel Git', icon: 'codicon-source-control', shortcut: '', description: 'Ver cambios de git', action: () => { onClose(); document.dispatchEvent(new CustomEvent('set-view', { detail: 'git' })); } },
    { id: 'format-document', label: 'Formatear documento', icon: 'codicon-symbol-color', shortcut: 'Shift+Alt+F', description: 'Formatear el código del editor activo', action: () => { onClose(); document.dispatchEvent(new CustomEvent('editor-command', { detail: 'format' })); } },
    { id: 'word-wrap', label: 'Alternar ajuste de línea', icon: 'codicon-word-wrap', shortcut: 'Alt+Z', description: 'Activar/desactivar word wrap', action: () => { onClose(); document.dispatchEvent(new CustomEvent('editor-command', { detail: 'wordWrap' })); } },
  ];

  const search = useCallback(async (q) => {
    if (mode === 'commands') {
      const filtered = COMMANDS.filter(c =>
        c.label.toLowerCase().includes(q.toLowerCase()) ||
        c.description.toLowerCase().includes(q.toLowerCase())
      );
      setResults(filtered);
      setSelectedIndex(0);
      return;
    }
    // File search
    if (!q.trim()) { setResults([]); return; }
    setIsLoading(true);
    if (window.electronAPI?.searchFilesInFolder) {
      const files = await window.electronAPI.searchFilesInFolder(workspacePath || '', q);
      setResults(files.slice(0, 20));
    }
    setIsLoading(false);
    setSelectedIndex(0);
  }, [mode, workspacePath]);

  useEffect(() => {
    if (!isOpen) { setQuery(''); setResults([]); setMode('files'); return; }
    setTimeout(() => inputRef.current?.focus(), 50);
    if (mode === 'commands') search('');
  }, [isOpen, mode]);

  useEffect(() => {
    const t = setTimeout(() => search(query), 150);
    return () => clearTimeout(t);
  }, [query, search]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); }
    if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[selectedIndex];
      if (!item) return;
      if (mode === 'commands') { item.action?.(); }
      else { onOpenFile?.(item); onClose(); }
    }
    if (e.key === 'Escape') onClose();
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (val.startsWith('>')) {
      setMode('commands');
      setQuery(val.slice(1));
    } else {
      setMode('files');
      setQuery(val);
    }
  };

  if (!isOpen) return null;

  const getFileIcon = (name = '') => {
    const n = name.toLowerCase();
    if (n.endsWith('.js') || n.endsWith('.jsx')) return { icon: 'codicon-file-code', color: '#f7df1e' };
    if (n.endsWith('.ts') || n.endsWith('.tsx')) return { icon: 'codicon-file-code', color: '#3178c6' };
    if (n.endsWith('.css')) return { icon: 'codicon-file-code', color: '#264de4' };
    if (n.endsWith('.html')) return { icon: 'codicon-file-code', color: '#e34f26' };
    if (n.endsWith('.json')) return { icon: 'codicon-file-code', color: '#f5c06f' };
    if (n.endsWith('.md')) return { icon: 'codicon-markdown', color: '#4f8cc9' };
    if (n.endsWith('.py')) return { icon: 'codicon-file-code', color: '#4285f4' };
    return { icon: 'codicon-file', color: 'var(--text-secondary)' };
  };

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 9998, backdropFilter: 'blur(2px)' }}
      />

      {/* Palette */}
      <div style={{
        position: 'fixed', top: '20%', left: '50%', transform: 'translateX(-50%)',
        width: 'min(600px, 90vw)', zIndex: 9999,
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
        overflow: 'hidden',
        animation: 'fadeIn 0.15s ease-out'
      }}>
        {/* Input */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
          <i className={`codicon ${mode === 'commands' ? 'codicon-chevron-right' : 'codicon-search'}`}
             style={{ fontSize: '16px', color: 'var(--accent-color)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={mode === 'commands' ? '>' + query : query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={mode === 'commands' ? '> Buscar comando...' : 'Buscar archivo... (> para comandos)'}
            style={{
              flex: 1, backgroundColor: 'transparent', border: 'none',
              color: 'var(--text-primary)', fontSize: '14px', outline: 'none',
              fontFamily: 'var(--font-main)'
            }}
          />
          {isLoading && <i className="codicon codicon-loading codicon-modifier-spin" style={{ fontSize: '14px', color: 'var(--accent-color)' }} />}
          <span style={{ fontSize: '10px', color: 'var(--text-secondary)', flexShrink: 0 }}>Esc para cerrar</span>
        </div>

        {/* Mode tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>
          {[['files', 'codicon-files', 'Archivos'], ['commands', 'codicon-symbol-event', 'Comandos']].map(([m, icon, label]) => (
            <div key={m} onClick={() => { setMode(m); setQuery(''); inputRef.current?.focus(); }}
              style={{
                padding: '6px 16px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
                color: mode === m ? 'var(--accent-color)' : 'var(--text-secondary)',
                borderBottom: mode === m ? '2px solid var(--accent-color)' : '2px solid transparent',
                fontWeight: mode === m ? '600' : '400', transition: 'all 0.15s'
              }}>
              <i className={`codicon ${icon}`} style={{ fontSize: '12px' }} />
              {label}
            </div>
          ))}
        </div>

        {/* Results */}
        <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
          {results.length === 0 && query && !isLoading && (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12px' }}>
              <i className="codicon codicon-search" style={{ fontSize: '28px', display: 'block', marginBottom: '8px', opacity: 0.3 }} />
              Sin resultados para "{query}"
            </div>
          )}
          {results.length === 0 && !query && mode === 'files' && (
            <div style={{ padding: '16px', color: 'var(--text-secondary)', fontSize: '11px', textAlign: 'center' }}>
              Empieza a escribir para buscar archivos en el proyecto
            </div>
          )}
          {results.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            if (mode === 'commands') {
              return (
                <div key={item.id} onClick={() => item.action?.()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '10px 16px', cursor: 'pointer',
                    backgroundColor: isSelected ? 'var(--bg-tertiary)' : 'transparent',
                    borderLeft: isSelected ? `3px solid var(--accent-color)` : '3px solid transparent',
                    transition: 'background 0.1s'
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <i className={`codicon ${item.icon}`} style={{ fontSize: '16px', color: isSelected ? 'var(--accent-color)' : 'var(--text-secondary)', flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: '500' }}>{item.label}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{item.description}</div>
                  </div>
                  {item.shortcut && (
                    <kbd style={{ fontSize: '10px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '2px 6px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                      {item.shortcut}
                    </kbd>
                  )}
                </div>
              );
            }
            const { icon, color } = getFileIcon(item.name);
            const shortPath = item.path?.replace(workspacePath, '').replace(/^[/\\]/, '') || item.path;
            return (
              <div key={item.path} onClick={() => { onOpenFile?.(item); onClose(); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '10px',
                  padding: '8px 16px', cursor: 'pointer',
                  backgroundColor: isSelected ? 'var(--bg-tertiary)' : 'transparent',
                  borderLeft: isSelected ? `3px solid var(--accent-color)` : '3px solid transparent',
                  transition: 'background 0.1s'
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <i className={`codicon ${icon}`} style={{ fontSize: '15px', color, flexShrink: 0 }} />
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: '500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', direction: 'rtl', textAlign: 'left' }}>{shortPath}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer hint */}
        <div style={{ padding: '6px 16px', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)', display: 'flex', gap: '16px', fontSize: '10px', color: 'var(--text-secondary)' }}>
          <span><kbd style={{ fontFamily: 'monospace', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '3px', padding: '1px 4px' }}>↑↓</kbd> navegar</span>
          <span><kbd style={{ fontFamily: 'monospace', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '3px', padding: '1px 4px' }}>Enter</kbd> abrir</span>
          <span><kbd style={{ fontFamily: 'monospace', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '3px', padding: '1px 4px' }}>&gt;</kbd> comandos</span>
        </div>
      </div>
    </>
  );
};

export default CommandPalette;
