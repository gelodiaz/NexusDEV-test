import React from 'react';
import { Palette } from 'lucide-react';

const IconButton = ({ icon, active, tooltip, onClick }) => {
  return (
    <div 
      onClick={onClick}
      style={{
        width: '48px',
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        color: active ? 'var(--accent-color)' : 'var(--text-secondary)',
        borderLeft: active ? '2px solid var(--accent-color)' : '2px solid transparent',
        transition: 'all 0.2s'
      }}
      title={tooltip}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.color = 'var(--text-primary)';
          e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.color = 'var(--text-secondary)';
          e.currentTarget.style.backgroundColor = 'transparent';
        }
      }}
    >
      {icon}
    </div>
  );
};

const LeftRail = ({ onToggleTheme, activeView = 'explorer', setActiveView }) => {
  return (
    <div style={{
      width: '48px',
      backgroundColor: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '12px 0',
      WebkitAppRegion: 'drag'
    }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', WebkitAppRegion: 'no-drag' }}>
        <IconButton 
          icon={<i className="codicon codicon-files" style={{ fontSize: '20px' }} />} 
          active={activeView === 'explorer'} 
          onClick={() => setActiveView?.('explorer')}
          tooltip="Archivos" 
        />
        <IconButton icon={<i className="codicon codicon-search" style={{ fontSize: '20px' }} />} active={activeView === 'search'} onClick={() => setActiveView?.('search')} tooltip="Buscar en archivos" />
        <IconButton 
          icon={<i className="codicon codicon-source-control" style={{ fontSize: '20px' }} />} 
          active={activeView === 'git'} 
          onClick={() => setActiveView?.('git')}
          tooltip="Control de Código" 
        />
        <IconButton 
          icon={<i className="codicon codicon-book" style={{ fontSize: '20px' }} />} 
          active={activeView === 'ai-guide'} 
          onClick={() => setActiveView?.('ai-guide')}
          tooltip="Guía de IA y Modelos" 
        />
        <IconButton icon={<i className="codicon codicon-extensions" style={{ fontSize: '20px' }} />} tooltip="Extensiones" />
        <IconButton icon={<i className="codicon codicon-terminal" style={{ fontSize: '20px' }} />} tooltip="Terminal" />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', WebkitAppRegion: 'no-drag' }}>
        <IconButton 
          icon={<Palette size={18} />} 
          tooltip="Temas" 
          onClick={onToggleTheme} 
        />
        <IconButton icon={<i className="codicon codicon-settings-gear" style={{ fontSize: '20px' }} />} tooltip="Ajustes" />
      </div>
    </div>
  );
};

export default LeftRail;
