import React, { useState, useEffect, useRef } from 'react';

const TerminalPanel = ({ isVisible, onClose }) => {
  const [processes, setProcesses] = useState([]);
  const [activeProcessId, setActiveProcessId] = useState(null);
  const [logs, setLogs] = useState({}); // { id: "log text..." }
  const [commandInput, setCommandInput] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  
  const terminalEndRef = useRef(null);

  useEffect(() => {
    if (window.electronAPI) {
      if (window.electronAPI.onProcessOutput) {
        window.electronAPI.onProcessOutput((id, data) => {
          setLogs(prev => ({
            ...prev,
            [id]: (prev[id] || '') + data
          }));
        });
      }
      if (window.electronAPI.onProcessExit) {
        window.electronAPI.onProcessExit((id, code) => {
          setLogs(prev => ({
            ...prev,
            [id]: (prev[id] || '') + `\n[Proceso terminado con código ${code}]\n`
          }));
          setProcesses(prev => prev.map(p => p.id === id ? { ...p, status: 'stopped' } : p));
        });
      }
    }
  }, []);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeProcessId, isVisible]);

  const startProcess = async (e) => {
    if (e && e.type === 'keydown' && e.key !== 'Enter') return;
    if (!commandInput.trim()) return;

    const id = Date.now().toString();
    // basic split for spawn (only spaces, doesn't handle quotes well but enough for demo)
    const parts = commandInput.trim().split(' ');
    const command = parts[0];
    const args = parts.slice(1);

    setProcesses(prev => [...prev, { id, command: commandInput, status: 'running' }]);
    setActiveProcessId(id);
    setLogs(prev => ({ ...prev, [id]: `> ${commandInput}\n` }));
    setCommandInput('');

    if (window.electronAPI) {
      const workspace = await window.electronAPI.getWorkspace();
      const res = await window.electronAPI.spawnProcess(id, command, args, workspace);
      if (!res.success) {
        setLogs(prev => ({ ...prev, [id]: (prev[id] || '') + `Error: ${res.message}\n` }));
        setProcesses(prev => prev.map(p => p.id === id ? { ...p, status: 'stopped' } : p));
      }
    }
  };

  const stopProcess = (id) => {
    if (window.electronAPI) {
      window.electronAPI.killProcess(id);
    }
  };

  const removeProcess = (id) => {
    stopProcess(id);
    setProcesses(prev => prev.filter(p => p.id !== id));
    if (activeProcessId === id) {
      setActiveProcessId(processes.length > 1 ? processes.find(p => p.id !== id).id : null);
    }
    const newLogs = { ...logs };
    delete newLogs[id];
    setLogs(newLogs);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => setIsDragOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const dataStr = e.dataTransfer.getData('application/json');
      if (dataStr) {
        const data = JSON.parse(dataStr);
        if (data.path) {
          // Insert file path into the command input
          setCommandInput(prev => prev ? `${prev} "${data.path}"` : `"${data.path}"`);
        }
      }
    } catch (err) { console.error('Terminal drop error:', err); }
  };


  if (!isVisible) return null;

  const activeLog = activeProcessId ? (logs[activeProcessId] || '') : '';

  return (
    <div style={{
      height: '250px',
      backgroundColor: 'var(--bg-secondary)',
      borderTop: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: '0 -4px 15px rgba(0,0,0,0.2)',
      zIndex: 50
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 16px',
        backgroundColor: 'var(--header-bg)',
        borderBottom: '1px solid var(--border-color)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-primary)', letterSpacing: '1px' }}>
            TERMINAL / RUN & DEBUG
          </span>
          <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', maxWidth: '400px' }}>
            {processes.map(p => (
              <div 
                key={p.id}
                onClick={() => setActiveProcessId(p.id)}
                style={{
                  padding: '4px 12px',
                  backgroundColor: activeProcessId === p.id ? 'var(--bg-tertiary)' : 'transparent',
                  border: `1px solid ${activeProcessId === p.id ? 'var(--accent-color)' : 'var(--border-color)'}`,
                  borderRadius: '4px',
                  fontSize: '11px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--text-primary)'
                }}
              >
                <div style={{ 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  backgroundColor: p.status === 'running' ? '#4CAF50' : '#F44336' 
                }} />
                <span style={{ maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.command}
                </span>
                <i 
                  className="codicon codicon-close" 
                  style={{ fontSize: '12px', opacity: 0.7 }}
                  onClick={(e) => { e.stopPropagation(); removeProcess(p.id); }}
                />
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          {activeProcessId && processes.find(p => p.id === activeProcessId)?.status === 'running' && (
            <i 
              className="codicon codicon-debug-stop" 
              style={{ cursor: 'pointer', color: '#F44336', fontSize: '16px' }}
              title="Stop Process"
              onClick={() => stopProcess(activeProcessId)}
            />
          )}
          {activeProcessId && (
            <i 
              className="codicon codicon-clear-all" 
              style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '16px' }}
              title="Clear Terminal"
              onClick={() => setLogs(prev => ({ ...prev, [activeProcessId]: '' }))}
            />
          )}
          <i 
            className="codicon codicon-close" 
            style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '16px' }}
            title="Close Panel"
            onClick={onClose}
          />
        </div>
      </div>

      {/* Main Terminal Area */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        
        {/* Output */}
        <div 
          style={{ 
            flex: 1, 
            padding: '12px', 
            backgroundColor: isDragOver ? '#0a1a0a' : '#000', 
            overflowY: 'auto',
            fontFamily: 'Consolas, "Courier New", monospace',
            fontSize: '12px',
            color: '#00FF00',
            whiteSpace: 'pre-wrap',
            position: 'relative',
            border: isDragOver ? '2px dashed #00FF00' : '2px solid transparent',
            transition: 'border 0.15s, background 0.15s'
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isDragOver && (
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backgroundColor: 'rgba(0,255,0,0.05)',
              zIndex: 10, pointerEvents: 'none'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#00FF00', fontSize: '13px', fontWeight: '600' }}>
                <i className="codicon codicon-file-add" style={{ fontSize: '20px' }} />
                Suelta para insertar la ruta en el comando
              </div>
            </div>
          )}
          {activeProcessId ? (
            <>
              {activeLog}
              <div ref={terminalEndRef} />
            </>
          ) : (
            <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', opacity: 0.5 }}>
              No hay procesos activos. Escribe un comando para empezar.
            </div>
          )}
        </div>
      </div>

      {/* Input Bar */}
      <div style={{
        padding: '8px 16px',
        backgroundColor: 'var(--bg-tertiary)',
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}>
        <i className="codicon codicon-terminal" style={{ color: 'var(--accent-color)', fontSize: '14px' }} />
        <input
          type="text"
          value={commandInput}
          onChange={(e) => setCommandInput(e.target.value)}
          onKeyDown={startProcess}
          placeholder="Ej: npm run dev, node script.js, python main.py..."
          style={{
            flex: 1,
            backgroundColor: 'transparent',
            border: 'none',
            color: 'var(--text-primary)',
            fontSize: '12px',
            outline: 'none',
            fontFamily: 'Consolas, "Courier New", monospace'
          }}
        />
        <button
          onClick={startProcess}
          disabled={!commandInput.trim()}
          style={{
            background: 'var(--accent-color)',
            border: 'none',
            color: '#000',
            padding: '4px 12px',
            borderRadius: '4px',
            fontSize: '11px',
            fontWeight: 'bold',
            cursor: commandInput.trim() ? 'pointer' : 'default',
            opacity: commandInput.trim() ? 1 : 0.5
          }}
        >
          Ejecutar
        </button>
      </div>
    </div>
  );
};

export default TerminalPanel;
