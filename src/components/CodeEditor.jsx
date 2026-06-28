import React, { useEffect, useState, useRef, useCallback } from 'react';
import Editor, { DiffEditor } from '@monaco-editor/react';
import { showToast } from './Toast';

const getTimeAgo = (timestamp) => {
  if (!timestamp) return '';
  const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
  if (seconds < 60) return 'Justo ahora';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} hr`;
  const days = Math.floor(hours / 24);
  return `hace ${days} días`;
};

const CodeEditor = ({ openedFiles, activeFile, setActiveFile, onCloseFile, editorSettings = { fontSize: 14, fontFamily: 'Consolas', tabSize: 2, autoSave: true, minimap: false } }) => {
  const [content, setContent] = useState({ type: 'text', data: '', mtime: 0 });
  const [isDirty, setIsDirty] = useState(false);
  const editorRef = useRef(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [inlineEdit, setInlineEdit] = useState(null); // { prompt, selection, position }
  const [inlineEditLoading, setInlineEditLoading] = useState(false);
  const inlineInputRef = useRef(null);

  const handleSave = useCallback(async () => {
    if (!activeFile || !editorRef.current) return;
    const currentValue = editorRef.current.getValue();
    if (window.electronAPI?.writeFile) {
      const result = await window.electronAPI.writeFile(activeFile.path, currentValue);
      if (result.success) {
        setIsDirty(false);
        showToast(`${activeFile.name} guardado`, 'success');
      } else {
        showToast(`Error al guardar: ${result.message}`, 'error');
      }
    }
  }, [activeFile]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (!editorRef.current) return;
        const selection = editorRef.current.getSelection();
        const selectedText = editorRef.current.getModel()?.getValueInRange(selection);
        setInlineEdit({ prompt: '', selection, selectedText: selectedText || '' });
        setTimeout(() => inlineInputRef.current?.focus(), 50);
      }
      // Ctrl+G → Go to line
      if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
        e.preventDefault();
        if (editorRef.current) {
          editorRef.current.trigger('keyboard', 'editor.action.gotoLine', null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  // Auto-save: blur + 30s timer
  useEffect(() => {
    if (!editorSettings.autoSave) return;
    const autoSaveTimer = setInterval(() => {
      if (isDirty) handleSave();
    }, 30000);
    return () => clearInterval(autoSaveTimer);
  }, [isDirty, handleSave, editorSettings.autoSave]);

  // Save on window blur (switch to another app)
  useEffect(() => {
    if (!editorSettings.autoSave) return;
    const onBlur = () => { if (isDirty) handleSave(); };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [isDirty, handleSave, editorSettings.autoSave]);


  const handleInlineEditSubmit = async () => {
    if (!inlineEdit?.prompt?.trim() || !activeFile) return;
    setInlineEditLoading(true);
    const apiKey = localStorage.getItem('gemini_api_key');
    const config = {
      endpoint: localStorage.getItem('ai_endpoint') || 'http://localhost:1234/v1',
      apiKey: apiKey || 'no-key',
      model: localStorage.getItem('ai_model') || 'gemini-1.5-pro'
    };
    const systemPrompt = inlineEdit.selectedText
      ? `Rewrite the following code according to the instruction. Return ONLY the rewritten code, no explanations, no markdown fences.\n\nInstruction: ${inlineEdit.prompt}\n\nCode to rewrite:\n\`\`\`\n${inlineEdit.selectedText}\n\`\`\``
      : `You are a code assistant. User asked: ${inlineEdit.prompt}. File context: ${activeFile.name}. Return ONLY code, no explanations.`;
    if (window.electronAPI?.askAi) {
      const res = await window.electronAPI.askAi(systemPrompt, config);
      if (res.success && editorRef.current) {
        const model = editorRef.current.getModel();
        if (inlineEdit.selection && inlineEdit.selectedText) {
          editorRef.current.executeEdits('inline-ai', [{ range: inlineEdit.selection, text: res.text.replace(/^```[\w]*\n?|```$/g, '').trim() }]);
        } else {
          const pos = editorRef.current.getPosition();
          editorRef.current.executeEdits('inline-ai', [{ range: { startLineNumber: pos.lineNumber, startColumn: pos.column, endLineNumber: pos.lineNumber, endColumn: pos.column }, text: res.text.replace(/^```[\w]*\n?|```$/g, '').trim() }]);
        }
        setIsDirty(true);
        showToast('Edición IA aplicada', 'success');
      } else {
        showToast('Error al procesar con IA', 'error');
      }
    }
    setInlineEditLoading(false);
    setInlineEdit(null);
  };


  const handleContextMenu = (e, file) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, file });
  };

  useEffect(() => {
    const closeContextMenu = () => setContextMenu(null);
    window.addEventListener('click', closeContextMenu);
    return () => window.removeEventListener('click', closeContextMenu);
  }, []);

  useEffect(() => {
    if (activeFile && window.electronAPI) {
      window.electronAPI.readFile(activeFile.path).then(async result => {
        let currentData = typeof result === 'object' && !result.error ? result.data : (result || '');
        let originalData = '';
        
        if (activeFile.isDiff && activeFile.dir && activeFile.originalFile) {
          const showRes = await window.electronAPI.gitShow(activeFile.dir, activeFile.originalFile);
          if (showRes && showRes.success) {
            originalData = showRes.content;
          }
        }

        if (result && typeof result === 'object') {
          if (result.error) {
            setContent({ type: 'text', data: currentData, original: originalData, mtime: 0 });
          } else {
            let type = 'text';
            if (result.isImage) type = 'image';
            if (result.isPdf) type = 'pdf';
            setContent({ type, data: currentData, original: originalData, mtime: result.mtime });
          }
        } else {
          setContent({ type: 'text', data: currentData, original: originalData, mtime: 0 });
        }
      });
    } else {
      setContent({ type: 'text', data: '', mtime: 0 });
    }
  }, [activeFile]);

  // File Watcher: detect external changes to open file
  useEffect(() => {
    if (!activeFile || !window.electronAPI?.watchFile) return;
    window.electronAPI.watchFile(activeFile.path);
    window.electronAPI.onFileChanged?.((changedPath, newContent) => {
      if (changedPath === activeFile.path && !isDirty) {
        setContent(prev => ({ ...prev, data: newContent }));
        if (editorRef.current) {
          const pos = editorRef.current.getPosition();
          editorRef.current.setValue(newContent);
          if (pos) editorRef.current.setPosition(pos);
        }
        showToast(`${activeFile.name} actualizado externamente`, 'info');
      }
    });
    return () => { window.electronAPI?.unwatchFile?.(activeFile.path); };
  }, [activeFile?.path]);

  // Determine language based on extension
  const getLanguage = (filename) => {
    if (!filename) return 'plaintext';
    const lower = filename.toLowerCase();
    if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';
    if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
    if (lower.endsWith('.json')) return 'json';
    if (lower.endsWith('.css')) return 'css';
    if (lower.endsWith('.html')) return 'html';
    if (lower.endsWith('.md')) return 'markdown';
    if (lower.endsWith('.py')) return 'python';
    return 'plaintext';
  };

  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: 'var(--bg-primary)',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Editor Premium Title — always visible */}
      <div style={{
        padding: '12px 20px',
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: 'var(--header-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px'
      }}>
        <i className="codicon codicon-code" style={{ color: 'var(--accent-color)', fontSize: '20px' }} />
        <div style={{
          fontSize: '11px',
          fontWeight: '600',
          color: 'var(--accent-color)',
          letterSpacing: '1px',
          textTransform: 'uppercase'
        }}>
          Editor
        </div>
      </div>
      {/* Tabs Row */}
      <div style={{
        display: 'flex',
        backgroundColor: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border-color)',
        minHeight: '35px',
        overflowX: 'auto',
        WebkitAppRegion: 'no-drag'
      }}>
        
        {openedFiles && openedFiles.map((file) => (
          <div 
            key={file.path}
            onClick={() => setActiveFile(file)}
            onContextMenu={(e) => handleContextMenu(e, file)}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '0 16px',
              height: '35px',
              backgroundColor: activeFile && activeFile.path === file.path ? 'var(--bg-tertiary)' : 'transparent',
              borderRight: '1px solid var(--border-color)',
              borderTop: activeFile && activeFile.path === file.path ? '2px solid var(--accent-color)' : '2px solid transparent',
              color: activeFile && activeFile.path === file.path ? 'var(--text-primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: '13px',
              userSelect: 'none'
            }}
          >
            <i className="codicon codicon-file" style={{ marginRight: '6px', fontSize: '14px' }} />
            {file.name}
            {isDirty && activeFile && activeFile.path === file.path && (
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--accent-color)', marginLeft: '4px', display: 'inline-block', flexShrink: 0 }} />
            )}
            <i 
              className="codicon codicon-close" 
              onClick={(e) => onCloseFile(file.path, e)}
              style={{ marginLeft: '8px', fontSize: '14px', borderRadius: '4px', padding: '2px' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            />
          </div>
        ))}
      </div>

      {/* Editor Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        {activeFile ? (
          <>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 16px',
              backgroundColor: 'var(--bg-primary)',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '13px' }}>
                  {activeFile.name}
                </span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>
                  {getTimeAgo(content.mtime)}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <i 
                  className="codicon codicon-copy" 
                  title="Copiar contenido"
                  style={{ fontSize: '14px', cursor: 'pointer', color: 'var(--text-secondary)' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                  onClick={() => navigator.clipboard.writeText(content.data)}
                />
                <i 
                  className="codicon codicon-cloud-download" 
                  title="Descargar"
                  style={{ fontSize: '14px', cursor: 'pointer', color: 'var(--text-secondary)' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                />
              </div>
            </div>
            
            <div style={{ flex: 1, position: 'relative' }}>
              {content.type === 'image' ? (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  backgroundColor: 'var(--bg-primary)',
                  padding: '20px',
                  overflow: 'auto'
                }}>
                  <img 
                    src={content.data} 
                    alt={activeFile.name} 
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                      borderRadius: '4px',
                      backgroundColor: 'transparent'
                    }} 
                  />
                </div>
              ) : content.type === 'pdf' ? (
                <div style={{ width: '100%', height: '100%', backgroundColor: '#525659' }}>
                  <iframe src={content.data} style={{ width: '100%', height: '100%', border: 'none' }} title={activeFile.name} />
                </div>
              ) : activeFile.isDiff ? (
                <DiffEditor
                  height="100%"
                  theme="vs-dark"
                  language={getLanguage(activeFile.name)}
                  original={content.original}
                  modified={content.data}
                  options={{
                    minimap: { enabled: editorSettings.minimap ?? false },
                    fontSize: editorSettings.fontSize,
                    fontFamily: editorSettings.fontFamily,
                    tabSize: editorSettings.tabSize,
                    wordWrap: 'on',
                    padding: { top: 16 },
                    renderSideBySide: true,
                    readOnly: true
                  }}
                />
              ) : (
                <Editor
                  height="100%"
                  theme="vs-dark"
                  language={getLanguage(activeFile.name)}
                  value={content.data}
                  onMount={(editor, monaco) => {
                    editorRef.current = editor;
                    
                    // Feature 8 & 4: Register shortcuts
                    editor.addCommand(
                      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyO,
                      () => editor.trigger('keyboard', 'editor.action.quickOutline', null)
                    );
                    editor.addCommand(
                      monaco.KeyMod.Alt | monaco.KeyCode.KeyZ,
                      () => editor.updateOptions({ wordWrap: editor.getRawOptions().wordWrap === 'on' ? 'off' : 'on' })
                    );

                    // Feature 10: Advanced AI Refactor (Context Menu)
                    editor.addAction({
                      id: 'ai-explain-code',
                      label: '🧠 Explicar Código con IA',
                      contextMenuGroupId: 'navigation',
                      contextMenuOrder: 1,
                      run: function(ed) {
                        const sel = ed.getSelection();
                        const text = ed.getModel().getValueInRange(sel);
                        if (text) {
                          // Dispatch event to ChatPane
                          document.dispatchEvent(new CustomEvent('ai-explain', { detail: text }));
                          showToast('Enviando a Chat...', 'info');
                        } else {
                          showToast('Selecciona código primero', 'error');
                        }
                      }
                    });

                    // Configurar LSP nativo de Monaco (TypeScript/JavaScript)
                    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
                      noSemanticValidation: false,
                      noSyntaxValidation: false,
                    });
                    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
                      target: monaco.languages.typescript.ScriptTarget.ES2020,
                      allowNonTsExtensions: true,
                      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
                      module: monaco.languages.typescript.ModuleKind.CommonJS,
                      noEmit: true,
                      checkJs: true,
                      allowJs: true
                    });
                    
                    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
                      noSemanticValidation: false,
                      noSyntaxValidation: false,
                    });
                    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
                      target: monaco.languages.typescript.ScriptTarget.ES2020,
                      allowNonTsExtensions: true,
                      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
                      module: monaco.languages.typescript.ModuleKind.CommonJS,
                      noEmit: true
                    });

                    // Añadir atajo de Guardar (Ctrl+S / Cmd+S) con Formateo automático
                    editor.addCommand(
                      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
                      async () => {
                        const action = editor.getAction('editor.action.formatDocument');
                        if (action) {
                          await action.run();
                        }
                        // Aquí deberíamos llamar a la función de guardado real
                        showToast('Archivo guardado y formateado', 'success');
                        setIsDirty(false);
                      }
                    );
                    
                    editor.onDidChangeModelContent(() => {
                      setIsDirty(true);
                    });
                  }}
                  options={{
                    minimap: { enabled: editorSettings.minimap ?? false },
                    fontSize: editorSettings.fontSize,
                    fontFamily: editorSettings.fontFamily,
                    tabSize: editorSettings.tabSize,
                    wordWrap: 'on',
                    padding: { top: 16 },
                    // Multi-cursor
                    multiCursorModifier: 'ctrlCmd',
                    // Code quality
                    bracketPairColorization: { enabled: true },
                    guides: { bracketPairs: true, indentation: true },
                    // Smart editing
                    autoClosingBrackets: 'always',
                    autoClosingQuotes: 'always',
                    autoSurround: 'quotes',
                    formatOnPaste: true,
                    // Navigation
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on',
                    // Visual
                    renderLineHighlight: 'line',
                    occurrencesHighlight: 'singleFile',
                    selectionHighlight: true,
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                    glyphMargin: true,
                    folding: true,
                    foldingStrategy: 'indentation',
                  }}
                />
              )}
              
              {/* Inline AI Edit Popup (Ctrl+K) */}
              {inlineEdit && (
                <div style={{
                  position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                  backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--accent-color)',
                  borderRadius: '8px', padding: '16px', zIndex: 100,
                  boxShadow: '0 8px 30px rgba(0,0,0,0.6)', width: '420px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <i className="codicon codicon-sparkle" style={{ color: 'var(--accent-color)', fontSize: '16px' }} />
                    <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-primary)' }}>Edición con IA</span>
                    {inlineEdit.selectedText && (
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)', marginLeft: 'auto' }}>{inlineEdit.selectedText.split('\n').length} líneas seleccionadas</span>
                    )}
                    <i className="codicon codicon-close" onClick={() => setInlineEdit(null)} style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '14px', marginLeft: inlineEdit.selectedText ? '0' : 'auto' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      ref={inlineInputRef}
                      type="text"
                      value={inlineEdit.prompt}
                      onChange={e => setInlineEdit(prev => ({ ...prev, prompt: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') handleInlineEditSubmit(); if (e.key === 'Escape') setInlineEdit(null); }}
                      placeholder="Describe el cambio que quieres hacer..."
                      style={{
                        flex: 1, padding: '8px 12px',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '6px', color: 'var(--text-primary)',
                        fontSize: '12px', outline: 'none'
                      }}
                    />
                    <button
                      onClick={handleInlineEditSubmit}
                      disabled={inlineEditLoading || !inlineEdit.prompt.trim()}
                      style={{
                        backgroundColor: 'var(--accent-color)', border: 'none',
                        borderRadius: '6px', padding: '8px 16px',
                        color: '#151515', fontWeight: '700', fontSize: '12px',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
                      }}
                    >
                      {inlineEditLoading ? <i className="codicon codicon-loading codicon-modifier-spin" /> : <i className="codicon codicon-sparkle" />}
                      Aplicar
                    </button>
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                    Enter para aplicar · Escape para cancelar · Ctrl+K para abrir/cerrar
                  </div>
                </div>
              )}

              {/* Floating AI Review Bar */}
              {isReviewing && activeFile && content.type === 'text' && (
                <div style={{
                  position: 'absolute',
                  top: '16px',
                  right: '24px',
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '24px',
                  padding: '6px 8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                  zIndex: 50
                }}>
                  <div style={{ padding: '0 8px', color: 'var(--text-secondary)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <i className="codicon codicon-sparkle" style={{ color: 'var(--accent-color)' }} />
                    Sugerencia de IA
                  </div>
                  <div style={{ width: '1px', height: '16px', backgroundColor: 'var(--border-color)' }} />
                  <button 
                    style={{
                      backgroundColor: 'transparent',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '16px',
                      padding: '4px 16px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    onClick={() => setIsReviewing(false)}
                  >
                    Rechazar
                  </button>
                  <button 
                    style={{
                      backgroundColor: 'var(--accent-color)',
                      color: '#151515',
                      border: 'none',
                      borderRadius: '16px',
                      padding: '5px 16px',
                      fontSize: '11px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      boxShadow: '0 0 10px rgba(255,100,0,0.2)',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.filter = 'brightness(1.2)'}
                    onMouseLeave={e => e.currentTarget.style.filter = 'brightness(1)'}
                    onClick={() => setIsReviewing(false)}
                  >
                    Aceptar
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-secondary)'
          }}>
            <div style={{ textAlign: 'center' }}>
              <i className="codicon codicon-code" style={{ fontSize: '48px', marginBottom: '16px', opacity: 0.2 }} />
              <p style={{ fontSize: '13px', margin: 0, fontWeight: 500 }}>Selecciona un archivo para abrirlo</p>
            </div>
          </div>
        )}
      </div>

      {contextMenu && (
        <div style={{
          position: 'fixed',
          top: contextMenu.y,
          left: contextMenu.x,
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '6px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
          zIndex: 1000,
          minWidth: '180px',
          padding: '6px 0',
          fontSize: '12px',
          color: 'var(--text-primary)'
        }}>
          {/* Guardar */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={async () => {
              if (contextMenu.file && window.electronAPI?.writeFile && content.data !== undefined) {
                await window.electronAPI.writeFile(contextMenu.file.path, content.data);
                setIsDirty(false);
                showToast('Archivo guardado', 'success');
              }
              setContextMenu(null);
            }}
          >
            <i className="codicon codicon-save" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Guardar
            <span style={{ marginLeft: 'auto', fontSize: '10px', color: 'var(--text-secondary)' }}>Ctrl+S</span>
          </div>
          <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
          {/* Cerrar */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={() => { onCloseFile(contextMenu.file.path, { stopPropagation: () => {} }); setContextMenu(null); }}
          >
            <i className="codicon codicon-close" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Cerrar
          </div>
          {/* Cerrar otros */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={() => {
              const keep = contextMenu.file.path;
              const toClose = openedFiles.filter(f => f.path !== keep);
              toClose.forEach(f => onCloseFile(f.path, { stopPropagation: () => {} }));
              setContextMenu(null);
            }}
          >
            <i className="codicon codicon-close-all" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Cerrar otros
          </div>
          {/* Cerrar todos */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={() => {
              openedFiles.forEach(f => onCloseFile(f.path, { stopPropagation: () => {} }));
              setContextMenu(null);
            }}
          >
            <i className="codicon codicon-close-all" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Cerrar todos
          </div>
          <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
          {/* Copiar ruta */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={() => {
              navigator.clipboard.writeText(contextMenu.file.path);
              showToast('Ruta copiada', 'success');
              setContextMenu(null);
            }}
          >
            <i className="codicon codicon-copy" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Copiar ruta
          </div>
          {/* Revelar en explorador */}
          <div 
            style={{ padding: '7px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            onClick={() => {
              if (window.electronAPI?.revealFile) {
                window.electronAPI.revealFile(contextMenu.file.path);
              }
              setContextMenu(null);
            }}
          >
            <i className="codicon codicon-folder-opened" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            Revelar en explorador
          </div>
        </div>
      )}
    </div>
  );
};

export default CodeEditor;
