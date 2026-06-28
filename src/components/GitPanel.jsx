import React, { useState } from 'react';

const GitPanel = ({ gitStatus, workspacePath }) => {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCommit = async () => {
    if (!message.trim() || !gitStatus?.files?.length) return;
    
    setLoading(true);
    if (window.electronAPI) {
      const res = await window.electronAPI.gitCommit(workspacePath, message);
      if (res.success) {
        setMessage('');
      } else {
        alert('Error al hacer commit: ' + res.message);
      }
    }
    setLoading(false);
  };

  const hasChanges = gitStatus?.files && gitStatus.files.length > 0;

  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: 'var(--bg-secondary)',
      display: 'flex',
      flexDirection: 'column',
      color: 'var(--text-primary)'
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
        <i className="codicon codicon-source-control" style={{ color: 'var(--accent-color)', fontSize: '20px' }} />
        <div style={{
          fontSize: '11px',
          fontWeight: '600',
          color: 'var(--accent-color)',
          letterSpacing: '1px',
          textTransform: 'uppercase'
        }}>
          Control de Código
        </div>
      </div>

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <textarea
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Mensaje de confirmación (Commit)"
          rows={3}
          style={{
            width: '100%',
            backgroundColor: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-primary)',
            padding: '8px',
            borderRadius: '4px',
            resize: 'none',
            outline: 'none',
            fontFamily: 'var(--font-main)'
          }}
        />
        <button
          onClick={handleCommit}
          disabled={!hasChanges || loading || !message.trim()}
          style={{
            backgroundColor: (hasChanges && message.trim() && !loading) ? 'var(--accent-color)' : 'var(--bg-tertiary)',
            color: (hasChanges && message.trim() && !loading) ? '#151515' : 'var(--text-secondary)',
            border: 'none',
            padding: '8px',
            borderRadius: '4px',
            cursor: (hasChanges && message.trim() && !loading) ? 'pointer' : 'not-allowed',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'all 0.2s'
          }}
        >
          <i className="codicon codicon-check" />
          {loading ? 'Confirmando...' : 'Confirmar Cambios'}
        </button>
      </div>

      <div style={{ padding: '0 16px', flex: 1, overflowY: 'auto' }}>
        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px', fontWeight: 'bold' }}>
          Cambios {gitStatus?.files?.length ? `(${gitStatus.files.length})` : ''}
        </div>
        
        {!hasChanges ? (
          <div style={{ color: 'var(--text-secondary)', fontSize: '12px', textAlign: 'center', marginTop: '20px' }}>
            No hay cambios pendientes.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {gitStatus.files.map((f, i) => {
              const code = f.code.trim();
              const isNew = code === '??' || code === 'A';
              const color = isNew ? '#73c991' : '#e2c08d';
              return (
                <div 
                  key={i} 
                  onClick={() => {
                    // Tell App to open this file

                    const absPath = workspacePath + '\\' + f.file.replace(/\//g, '\\');
                    document.dispatchEvent(new CustomEvent('open-file-from-git', { 
                      detail: { name: f.file.split('/').pop() + ' (Diff)', path: absPath, isDirectory: false, isDiff: true, originalFile: f.file, dir: workspacePath } 
                    }));
                  }}
                  style={{ 
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                    fontSize: '12px', padding: '6px 8px', backgroundColor: 'var(--bg-primary)', 
                    borderRadius: '4px', cursor: 'pointer', transition: 'background 0.2s',
                    border: '1px solid transparent'
                  }}
                  onMouseEnter={e => e.currentTarget.style.border = '1px solid var(--border-color)'}
                  onMouseLeave={e => e.currentTarget.style.border = '1px solid transparent'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                    <i className="codicon codicon-file" style={{ color: 'var(--text-secondary)' }} />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.file}</span>
                  </div>
                  <span style={{ color, fontWeight: 'bold', fontSize: '11px' }}>{isNew ? 'U' : code}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default GitPanel;
