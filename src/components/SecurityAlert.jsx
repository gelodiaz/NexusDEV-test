import React, { useState } from 'react';
import { AlertTriangle, Terminal, FileCode, Check, X } from 'lucide-react';

const SecurityAlert = ({ request, onRespond, onReviewChanges }) => {
  const [responded, setResponded] = useState(false);

  const [approvedStatus, setApprovedStatus] = useState(null);
  const [undoStatus, setUndoStatus] = useState('none');

  const handleResponse = (approved, always = false) => {
    setResponded(true);
    setApprovedStatus(approved);
    onRespond(request.id, approved, always);
  };

  const handleReview = () => {
    onReviewChanges(request);
  };

  const handleUndo = async () => {
    if (window.electronAPI && request.details?.path && typeof request.details?.oldContent === 'string') {
      const res = await window.electronAPI.undoFileWrite(request.details.path, request.details.oldContent);
      if (res.success) setUndoStatus('undone');
    }
  };

  const isCommand = request.type === 'run_command';
  
  if (responded) {
    return (
      <div style={{
        padding: '10px 12px',
        backgroundColor: 'var(--bg-primary)',
        borderRadius: '6px',
        color: 'var(--text-secondary)',
        fontSize: '12px',
        fontStyle: 'italic',
        borderLeft: `2px solid ${isCommand ? '#fbbf24' : '#2ea09b'}`,
        margin: '8px 0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: approvedStatus ? '0 0 10px rgba(46, 160, 155, 0.1)' : 'none'
      }}>
        <span>
          {isCommand ? 'Comando' : 'Archivo'} {approvedStatus ? 'aprobado y procesado.' : 'rechazado.'}
          {undoStatus === 'undone' && ' (Deshecho ↩️)'}
        </span>
        {approvedStatus && !isCommand && undoStatus === 'none' && (
          <button 
            onClick={handleUndo} 
            style={{ 
              background: 'transparent', 
              border: '1px solid var(--accent-color)', 
              color: 'var(--accent-color)', 
              borderRadius: '4px', 
              cursor: 'pointer', 
              padding: '4px 8px', 
              fontSize: '11px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontStyle: 'normal',
              fontWeight: 'bold'
            }}>
            ↩️ Deshacer
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{
      backgroundColor: 'var(--bg-tertiary)',
      border: `1px solid ${isCommand ? '#fbbf24' : '#2ea09b'}`,
      borderRadius: '8px',
      padding: '12px',
      marginTop: '8px',
      marginBottom: '8px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      animation: 'fadeIn 0.3s ease-out'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: isCommand ? '#fbbf24' : 'var(--accent-color)', fontWeight: 'bold' }}>
        <AlertTriangle size={18} />
        <span>El agente solicita tu aprobación</span>
      </div>
      
      <div style={{ 
        backgroundColor: 'var(--bg-primary)', 
        padding: '10px', 
        borderRadius: '6px',
        fontSize: '13px',
        color: 'var(--text-primary)',
        fontFamily: 'monospace',
        wordBreak: 'break-all'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
          {isCommand ? <Terminal size={14} /> : <FileCode size={14} />}
          <span style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold', letterSpacing: '0.5px' }}>
            {isCommand ? 'Ejecutar Comando' : 'Modificar Archivo'}
          </span>
        </div>
        {isCommand ? request.details.command : request.details.path}
      </div>

      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <button 
          onClick={() => handleResponse(false)}
          style={{
            backgroundColor: 'transparent',
            border: '1px solid #ef4444',
            color: '#ef4444',
            padding: '6px 16px',
            borderRadius: '4px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: '600'
          }}>
          <X size={14} /> Rechazar
        </button>
        {isCommand ? (
          <>
            <button 
              onClick={() => handleResponse(true, false)}
              style={{
                backgroundColor: '#fbbf24',
                border: 'none',
                color: '#000',
                fontWeight: 'bold',
                padding: '6px 12px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px'
              }}>
              <Check size={14} /> Aprobar vez
            </button>
            <button 
              onClick={() => handleResponse(true, true)}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid #fbbf24',
                color: '#fbbf24',
                fontWeight: 'bold',
                padding: '6px 12px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px'
              }}>
              <Check size={14} /> Siempre
            </button>
          </>
        ) : (
          <>
            <button 
              onClick={() => handleResponse(true, true)}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid var(--accent-color)',
                color: 'var(--accent-color)',
                fontWeight: 'bold',
                padding: '6px 12px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px'
              }}>
              <Check size={14} /> Siempre
            </button>
            <button 
              onClick={handleReview}
              style={{
                backgroundColor: 'var(--accent-color)',
                border: 'none',
                color: '#000',
                fontWeight: 'bold',
                padding: '6px 12px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px'
              }}>
              🔍 Revisar
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default SecurityAlert;
