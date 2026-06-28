import React from 'react';
import { DiffEditor } from '@monaco-editor/react';
import { X, Check } from 'lucide-react';

const DiffModal = ({ oldContent, newContent, fileName, onAccept, onReject }) => {
  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        width: '90%',
        height: '85%',
        backgroundColor: 'var(--bg-primary)',
        borderRadius: '12px',
        border: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
        animation: 'fadeIn 0.2s ease-out'
      }}>
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--bg-secondary)'
        }}>
          <div>
            <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '16px' }}>
              Revisión de Cambios (AI)
            </h3>
            <span style={{ color: 'var(--text-secondary)', fontSize: '13px', fontFamily: 'monospace' }}>
              {fileName}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              onClick={onReject}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                backgroundColor: 'transparent',
                border: '1px solid #ef4444',
                color: '#ef4444',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: '600'
              }}>
              <X size={16} /> Rechazar
            </button>
            <button 
              onClick={onAccept}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                backgroundColor: 'var(--accent-color)',
                border: 'none',
                color: '#000',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}>
              <Check size={16} /> Aceptar Cambios
            </button>
          </div>
        </div>

        <div style={{ flex: 1, padding: '2px', backgroundColor: 'var(--bg-primary)' }}>
          <DiffEditor
            original={oldContent || ''}
            modified={newContent || ''}
            language="javascript" // Will auto-detect or fall back
            theme="vs-dark"
            options={{
              readOnly: true,
              renderSideBySide: true,
              minimap: { enabled: false },
              ignoreTrimWhitespace: false,
              fontFamily: 'Consolas, "Courier New", monospace',
              fontSize: 14,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default DiffModal;
