import React from 'react';

const StatusBar = ({ activeFile, gitStatus }) => {
  const getLanguage = (filename) => {
    if (!filename) return '';
    const lower = filename.toLowerCase();
    if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.cjs')) return 'JavaScript React';
    if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'TypeScript React';
    if (lower.endsWith('.json')) return 'JSON';
    if (lower.endsWith('.css')) return 'CSS';
    if (lower.endsWith('.html')) return 'HTML';
    if (lower.endsWith('.md')) return 'Markdown';
    if (lower.endsWith('.py')) return 'Python';
    return 'Plain Text';
  };

  const language = activeFile ? getLanguage(activeFile.name) : '';

  const [agentMenuOpen, setAgentMenuOpen] = React.useState(false);
  
  // Auto-close agent menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('#antigravity-menu-container')) {
        setAgentMenuOpen(false);
      }
    };
    if (agentMenuOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [agentMenuOpen]);

  return (
    <div style={{
      height: '24px',
      backgroundColor: 'var(--bg-secondary)',
      borderTop: '1px solid var(--border-color)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 10px',
      fontSize: '12px',
      color: 'var(--text-secondary)',
      userSelect: 'none',
      zIndex: 100
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', height: '100%' }}>
        {gitStatus?.isRepo && (
          <div 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            title={`Git branch: ${gitStatus.branch}`}
          >
            <i className="codicon codicon-source-control" style={{ fontSize: '14px' }} /> {gitStatus.branch}
          </div>
        )}
        
        <div 
          style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <i className="codicon codicon-error" style={{ fontSize: '14px' }} /> 0
          <i className="codicon codicon-warning" style={{ fontSize: '14px', marginLeft: '4px' }} /> 0
        </div>

        <div 
          style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
          onClick={() => document.dispatchEvent(new CustomEvent('toggle-terminal'))}
          title="Terminal / Run & Debug"
        >
          <i className="codicon codicon-terminal" style={{ fontSize: '14px' }} />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', height: '100%', position: 'relative' }} id="antigravity-menu-container">
        <div 
          style={{ cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          Ln 14, Col 43
        </div>
        <div 
          style={{ cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          Espacios: 2
        </div>
        <div 
          style={{ cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          UTF-8
        </div>
        <div 
          style={{ cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          CRLF
        </div>
        {language && (
          <div 
            style={{ cursor: 'pointer' }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
          >
            {language}
          </div>
        )}
        


        <div 
          style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <i className="codicon codicon-check-all" style={{ fontSize: '14px' }} /> Prettier
        </div>
        <i 
          className="codicon codicon-bell" 
          style={{ fontSize: '14px', cursor: 'pointer' }} 
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        />
      </div>
    </div>
  );
};

export default StatusBar;
