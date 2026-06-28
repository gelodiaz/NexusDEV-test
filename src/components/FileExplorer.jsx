import React, { useState, useEffect } from 'react';
import { showToast } from './Toast';


const FileExplorer = ({ onOpenFile, gitStatus }) => {
  const [quickAccess, setQuickAccess] = useState([]);
  const [drives, setDrives] = useState([]);
  const [workspace, setWorkspace] = useState(null);

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getOsFolders().then(data => {
        setQuickAccess(data.folders);
        setDrives(data.drives);
      });
      window.electronAPI.getWorkspace().then(wsPath => {
        const name = wsPath.split('\\').pop();
        setWorkspace({ name, path: wsPath, isDirectory: true, icon: 'codicon-root-folder' });
      });
    }
  }, []);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: 'var(--bg-secondary)',
      display: 'flex',
      flexDirection: 'column',
    }}>
      <div style={{
        padding: '12px 20px',
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: 'var(--header-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px'
      }}>
        <i className="codicon codicon-files" style={{ color: 'var(--accent-color)', fontSize: '20px' }} />
        <div style={{
          fontSize: '11px',
          fontWeight: '600',
          color: 'var(--accent-color)',
          letterSpacing: '1px',
          textTransform: 'uppercase'
        }}>
          Explorador
        </div>
      </div>

      <div style={{ padding: '0 10px', overflowY: 'auto', flex: 1 }}>
        {workspace && (
          <div style={{
            backgroundColor: 'rgba(var(--accent-rgb, 255,193,7), 0.08)',
            borderRadius: '6px',
            padding: '4px',
            marginBottom: '12px',
            marginTop: '8px',
            border: '1px solid rgba(var(--accent-rgb, 255,193,7), 0.15)'
          }}>
            <SectionHeader title="Proyecto Actual" icon="codicon-pin" />
            <FileSystemItem item={workspace} customIcon="codicon-root-folder" onOpenFile={onOpenFile} gitStatus={gitStatus} isRoot={true} />
          </div>
        )}

        <SectionHeader title="Acceso rápido" icon="codicon-star-full" />
        {quickAccess.map(folder => (
          <FileSystemItem key={folder.path} item={{ ...folder, isDirectory: true }} customIcon={folder.icon} onOpenFile={onOpenFile} gitStatus={gitStatus} />
        ))}

        <div style={{ marginTop: '16px' }} />
        <SectionHeader title="Este equipo" icon="codicon-device-desktop" />
        {drives.map(drive => (
          <FileSystemItem key={drive.path} item={{ ...drive, isDirectory: true }} customIcon={drive.icon} onOpenFile={onOpenFile} gitStatus={gitStatus} />
        ))}
      </div>
    </div>
  );
};

const SectionHeader = ({ title, icon }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    padding: '2px 8px',
    color: 'var(--text-secondary)',
    fontSize: '10px',
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: '2px',
    marginTop: '6px'
  }}>
    <i className={`codicon ${icon}`} style={{ marginRight: '8px', color: 'var(--accent-color)', fontSize: '13px' }} />
    {title}
  </div>
);

const getIconProps = (name, isDirectory, isOpen) => {
  const lowerName = name.toLowerCase();

  if (isDirectory) {
    let color = '#517b7a'; // Muted cyan-grey for standard folders
    if (['node_modules'].includes(lowerName)) color = '#8bbf3a'; // Green
    else if (['src', 'source'].includes(lowerName)) color = '#d4863c'; // Orange
    else if (['test', 'tests', '__tests__'].includes(lowerName)) color = '#c85a5a'; // Red
    else if (['docs', '.vscode', '.github'].includes(lowerName)) color = '#4f8cc9'; // Blue
    else if (['public', 'assets'].includes(lowerName)) color = '#9179c1'; // Purple

    return {
      icon: isOpen ? 'codicon-folder-opened' : 'codicon-folder',
      color
    };
  }

  // Files
  if (lowerName === 'package.json' || lowerName === 'package-lock.json') return { icon: 'codicon-code', color: '#cb3837' }; // NPM Red
  if (lowerName.endsWith('.js') || lowerName.endsWith('.jsx') || lowerName.endsWith('.cjs')) return { icon: 'codicon-symbol-file', color: '#f7df1e' }; // JS Yellow
  if (lowerName.endsWith('.ts') || lowerName.endsWith('.tsx')) return { icon: 'codicon-symbol-file', color: '#3178c6' }; // TS Blue
  if (lowerName.endsWith('.json') || lowerName.includes('rc')) return { icon: 'codicon-json', color: '#f5c06f' }; // JSON Yellowish
  if (lowerName.endsWith('.md')) return { icon: 'codicon-markdown', color: '#4f8cc9' }; // Markdown Blue
  if (lowerName.endsWith('.css')) return { icon: 'codicon-file-media', color: '#264de4' }; // CSS Blue
  if (lowerName.endsWith('.html')) return { icon: 'codicon-browser', color: '#e34f26' }; // HTML Orange
  if (lowerName.includes('.git')) return { icon: 'codicon-git-commit', color: '#f14e32' }; // Git Red
  if (lowerName.endsWith('.svg') || lowerName.endsWith('.png')) return { icon: 'codicon-file-media', color: '#888888' };

  return { icon: 'codicon-file', color: 'var(--text-secondary)' };
};

const FileSystemItem = ({ item, customIcon, onOpenFile, gitStatus, depth = 0, onRefreshParent, isRoot = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [children, setChildren] = useState([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(item.name);
  const [isCreating, setIsCreating] = useState(null); // 'file' | 'folder'
  const [createValue, setCreateValue] = useState('');
  const searchInputRef = React.useRef(null);
  const renameRef = React.useRef(null);
  const createRef = React.useRef(null);

  const refreshChildren = async () => {
    if (item.isDirectory && window.electronAPI) {
      const items = await window.electronAPI.readDir(item.path);
      setChildren(items);
    }
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  useEffect(() => {
    const close = () => setContextMenu(null);
    if (contextMenu) {
      window.addEventListener('click', close);
      return () => window.removeEventListener('click', close);
    }
  }, [contextMenu]);

  const startRename = () => {
    setContextMenu(null);
    setIsRenaming(true);
    setRenameValue(item.name);
    setTimeout(() => { renameRef.current?.select(); }, 50);
  };

  const commitRename = async () => {
    if (!renameValue.trim() || renameValue === item.name) { setIsRenaming(false); return; }
    const dir = item.path.substring(0, item.path.lastIndexOf('\\'));
    const newPath = dir + '\\' + renameValue.trim();
    const res = await window.electronAPI.renameFile(item.path, newPath);
    if (res.success) { showToast(`Renombrado a ${renameValue}`, 'success'); onRefreshParent?.(); }
    else showToast(`Error: ${res.message}`, 'error');
    setIsRenaming(false);
  };

  const handleDelete = async () => {
    setContextMenu(null);
    if (window.electronAPI) {
      const confirmed = await window.electronAPI.showConfirmDialog({
        title: 'Eliminar',
        message: `¿Eliminar "${item.name}"?`,
        detail: item.isDirectory ? 'Se eliminará la carpeta y todo su contenido.' : 'Esta acción no se puede deshacer.'
      });
      if (confirmed) {
        const res = await window.electronAPI.deleteFile(item.path, item.isDirectory);
        if (res.success) { showToast(`${item.name} eliminado`, 'info'); onRefreshParent?.(); }
        else showToast(`Error: ${res.message}`, 'error');
      }
    }
  };

  const startCreate = (type) => {
    setContextMenu(null);
    setIsCreating(type);
    setCreateValue('');
    if (!isOpen) setIsOpen(true);
    setTimeout(() => { createRef.current?.focus(); }, 80);
  };

  const commitCreate = async () => {
    if (!createValue.trim()) { setIsCreating(null); return; }
    const newPath = item.path + '\\' + createValue.trim();
    let res;
    if (isCreating === 'file') res = await window.electronAPI.createFile(newPath);
    else res = await window.electronAPI.createFolder(newPath);
    if (res.success) {
      showToast(`${createValue} creado`, 'success');
      await refreshChildren();
      if (isCreating === 'file') onOpenFile?.({ name: createValue.trim(), path: newPath, isDirectory: false });
    } else showToast(`Error: ${res.message}`, 'error');
    setIsCreating(null);
  };


  const handleDragStart = (e) => {
    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'file', path: item.path, name: item.name }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    if (item.isDirectory) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setIsDragOver(true);
    }
  };

  const handleDragLeave = () => { setIsDragOver(false); };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (item.isDirectory && window.electronAPI) {
      try {
        const dataStr = e.dataTransfer.getData('application/json');
        if (!dataStr) return;
        const data = JSON.parse(dataStr);
        if (data.type === 'file' && data.path !== item.path) {
          const destPath = item.path + '\\\\' + data.name;
          const confirmed = await window.electronAPI.showConfirmDialog({
            title: 'Mover archivo',
            message: `¿Estás seguro que deseas mover "${data.name}" a "${item.name}"?`,
            detail: `Destino final: ${destPath}`
          });
          if (confirmed) {
            const result = await window.electronAPI.moveFile(data.path, destPath);
            if (result.success && isOpen) {
              const items = await window.electronAPI.readDir(item.path);
              setChildren(items);
            }
          }
        }
      } catch (err) { console.error("Drop error", err); }
    }
  };

  const toggleOpen = async () => {
    if (item.isDirectory) {
      if (!isOpen && window.electronAPI) {
        const items = await window.electronAPI.readDir(item.path);
        setChildren(items);
      }
      setIsOpen(!isOpen);
    } else {
      if (onOpenFile) onOpenFile(item);
    }
  };

  const handleSearchIconClick = (e) => {
    e.stopPropagation();
    setIsSearching(true);
    setSearchQuery('');
    setSearchResults([]);
    setTimeout(() => searchInputRef.current?.focus(), 50);
  };

  const handleSearch = async (e) => {
    if (e.key === 'Escape') {
      setIsSearching(false);
      setSearchResults([]);
      return;
    }
    if (e.key !== 'Enter') return;
    if (!searchQuery.trim()) return;
    setIsLoadingSearch(true);
    if (window.electronAPI?.searchFilesInFolder) {
      const results = await window.electronAPI.searchFilesInFolder(item.path, searchQuery);
      setSearchResults(results);
    }
    setIsLoadingSearch(false);
  };

  const { icon, color } = customIcon
    ? { icon: customIcon, color: 'var(--accent-color)' }
    : getIconProps(item.name, item.isDirectory, isOpen);

  let gitDecoration = null;
  if (gitStatus?.files && !item.isDirectory) {
    const gitFile = gitStatus.files.find(f => {
      const normalizedFile = f.file.replace(/\//g, '\\\\');
      return item.path.endsWith(normalizedFile);
    });
    if (gitFile) { gitDecoration = gitFile.code.trim(); }
  }

  const textColor = gitDecoration === 'M' ? '#e2c08d' : (gitDecoration === '??' || gitDecoration === 'A' ? '#73c991' : '#cccccc');

  return (
    <div>
      <div
        draggable
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onContextMenu={handleContextMenu}
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '2px 8px',
          cursor: 'pointer',
          color: textColor,
          borderRadius: '4px',
          fontSize: '13px',
          fontWeight: '400',
          letterSpacing: 'normal',
          userSelect: 'none',
          backgroundColor: isDragOver ? 'var(--bg-tertiary)' : isHovered ? 'var(--bg-tertiary)' : 'transparent',
          border: isDragOver ? '1px dashed var(--accent-color)' : '1px solid transparent'
        }}
        onClick={toggleOpen}
      >
        {item.isDirectory ? (
          <>
            <span style={{ marginRight: '4px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}>
              <i className={`codicon ${isOpen ? 'codicon-chevron-down' : 'codicon-chevron-right'}`} style={{ fontSize: '14px' }} />
            </span>
            <i className={`codicon ${icon}`} style={{ marginRight: '6px', color, fontSize: '15px' }} />
          </>
        ) : (
          <>
            <span style={{ width: '18px' }}></span>
            <i className={`codicon ${icon}`} style={{ marginRight: '6px', color, fontSize: '15px' }} />
          </>
        )}
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {isRenaming ? (
            <input
              ref={renameRef}
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setIsRenaming(false); }}
              onBlur={commitRename}
              onClick={e => e.stopPropagation()}
              style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--accent-color)', borderRadius: '3px', fontSize: '13px', padding: '1px 4px', width: '100%', outline: 'none' }}
            />
          ) : item.name}
        </span>
        {item.isDirectory && isHovered && !isSearching && !isRoot && (
          <i
            className="codicon codicon-search"
            title="Buscar en esta carpeta"
            onClick={handleSearchIconClick}
            style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '6px', opacity: 0.8, flexShrink: 0 }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--accent-color)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
          />
        )}
        
        {/* Workspace Root Hover Actions */}
        {isRoot && isHovered && (
          <div style={{ display: 'flex', gap: '8px', marginLeft: '6px', opacity: 0.8, flexShrink: 0 }}>
            <i className="codicon codicon-new-file" title="Nuevo archivo" onClick={(e) => { e.stopPropagation(); /* TODO: create file */ }} style={{ fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
            <i className="codicon codicon-new-folder" title="Nueva carpeta" onClick={(e) => { e.stopPropagation(); /* TODO: create folder */ }} style={{ fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
            <i className="codicon codicon-refresh" title="Actualizar" onClick={(e) => { e.stopPropagation(); if (isOpen && loadFolder) loadFolder(); else if (onRefreshParent) onRefreshParent(); }} style={{ fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
            <i className="codicon codicon-collapse-all" title="Colapsar todo" onClick={(e) => { e.stopPropagation(); setIsOpen(false); }} style={{ fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
          </div>
        )}

        {gitDecoration && (
          <span style={{
            fontSize: '10px',
            color: gitDecoration === 'M' ? '#e2c08d' : '#73c991',
            marginLeft: '4px',
            fontWeight: 'bold',
            flexShrink: 0
          }}>
            {gitDecoration === '??' ? 'U' : gitDecoration}
          </span>
        )}
      </div>

      {/* Search Bar (shown when searching inside folder) */}
      {item.isDirectory && isSearching && (
        <div style={{ padding: '4px 8px 4px 24px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--accent-color)',
            borderRadius: '4px',
            padding: '4px 8px'
          }}>
            <i className="codicon codicon-search" style={{ fontSize: '11px', color: 'var(--accent-color)' }} />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleSearch}
              placeholder="Buscar archivo... (Enter)"
              style={{
                flex: 1,
                backgroundColor: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '11px',
                outline: 'none',
              }}
            />
            {isLoadingSearch && (
              <i className="codicon codicon-loading codicon-modifier-spin" style={{ fontSize: '11px', color: 'var(--accent-color)' }} />
            )}
            <i
              className="codicon codicon-close"
              onClick={() => { setIsSearching(false); setSearchResults([]); }}
              style={{ fontSize: '11px', cursor: 'pointer', color: 'var(--text-secondary)' }}
            />
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div style={{ marginTop: '4px', backgroundColor: 'var(--bg-primary)', borderRadius: '4px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
              {searchResults.map((r, idx) => {
                const rIcon = getIconProps(r.name, false, false);
                return (
                  <div
                    key={idx}
                    onClick={() => { onOpenFile(r); setIsSearching(false); setSearchResults([]); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 8px',
                      cursor: 'pointer',
                      borderBottom: idx < searchResults.length - 1 ? '1px solid var(--border-color)' : 'none',
                      fontSize: '11px',
                      color: 'var(--text-primary)',
                    }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <i className={`codicon ${rIcon.icon}`} style={{ color: rIcon.color, fontSize: '13px', flexShrink: 0 }} />
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '9px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.path}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {!isLoadingSearch && searchResults.length === 0 && searchQuery && (
            <div style={{ padding: '8px', fontSize: '11px', color: 'var(--text-secondary)', textAlign: 'center' }}>
              Sin resultados para "{searchQuery}"
            </div>
          )}
        </div>
      )}
      {/* Context Menu */}
      {contextMenu && (
        <div onClick={e => e.stopPropagation()} style={{
          position: 'fixed', top: contextMenu.y, left: contextMenu.x,
          backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
          borderRadius: '6px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          zIndex: 9999, minWidth: '180px', padding: '4px 0', fontSize: '12px'
        }}>
          {item.isDirectory && (
            <>
              <div onClick={() => startCreate('file')} style={styles.ctxItem} onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                <i className="codicon codicon-new-file" style={{ color: 'var(--accent-color)' }} /> Nuevo Archivo
              </div>
              <div onClick={() => startCreate('folder')} style={styles.ctxItem} onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                <i className="codicon codicon-new-folder" style={{ color: 'var(--accent-color)' }} /> Nueva Carpeta
              </div>
              <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
            </>
          )}
          <div onClick={startRename} style={styles.ctxItem} onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <i className="codicon codicon-edit" /> Renombrar
          </div>
          <div onClick={() => { navigator.clipboard.writeText(item.path); setContextMenu(null); showToast('Ruta copiada', 'info'); }} style={styles.ctxItem} onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <i className="codicon codicon-copy" /> Copiar ruta
          </div>
          <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
          <div onClick={handleDelete} style={{ ...styles.ctxItem, color: '#F44336' }} onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <i className="codicon codicon-trash" style={{ color: '#F44336' }} /> Eliminar
          </div>
        </div>
      )}

      {/* Create new file/folder input */}
      {isCreating && item.isDirectory && (
        <div style={{ padding: '2px 8px 2px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--accent-color)', borderRadius: '4px', padding: '3px 8px' }}>
            <i className={`codicon ${isCreating === 'file' ? 'codicon-new-file' : 'codicon-new-folder'}`} style={{ fontSize: '12px', color: 'var(--accent-color)' }} />
            <input
              ref={createRef}
              type="text"
              value={createValue}
              onChange={e => setCreateValue(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') commitCreate(); if (e.key === 'Escape') setIsCreating(null); }}
              onBlur={commitCreate}
              placeholder={isCreating === 'file' ? 'nombre.ext' : 'nueva-carpeta'}
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '12px', outline: 'none' }}
            />
          </div>
        </div>
      )}


      {isOpen && children.length > 0 && (
        <div style={{ paddingLeft: '16px' }}>
          {children.map(child => (
            <FileSystemItem
              key={child.path}
              item={child}
              onOpenFile={onOpenFile}
              gitStatus={gitStatus}
              depth={depth + 1}
              onRefreshParent={refreshChildren}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const styles = {
  ctxItem: {
    padding: '7px 16px',
    cursor: 'pointer',
    color: 'var(--text-primary)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'transparent',
    transition: 'background 0.1s'
  }
};

export default FileExplorer;
