import React, { useState, useRef, useEffect } from 'react';
import { showToast } from './Toast';

const SearchPanel = () => {
  const [query, setQuery] = useState('');
  const [replace, setReplace] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchPath, setSearchPath] = useState('');
  const [expandedFiles, setExpandedFiles] = useState({});
  const inputRef = useRef(null);

  useEffect(() => {
    const load = async () => {
      if (window.electronAPI) {
        const ws = await window.electronAPI.getWorkspace();
        setSearchPath(ws);
      }
    };
    load();
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleSearch = async (e) => {
    if (e && e.key !== 'Enter') return;
    if (!query.trim()) return;
    setIsLoading(true);
    setResults([]);
    if (window.electronAPI?.searchInFiles) {
      const raw = await window.electronAPI.searchInFiles(searchPath, query);
      // Group by file
      const grouped = {};
      for (const r of raw) {
        if (!grouped[r.file]) grouped[r.file] = { file: r.file, name: r.name, matches: [] };
        grouped[r.file].matches.push({ line: r.line, text: r.text });
      }
      setResults(Object.values(grouped));
    }
    setIsLoading(false);
  };

  const toggleFile = (file) => {
    setExpandedFiles(prev => ({ ...prev, [file]: !prev[file] }));
  };

  const totalMatches = results.reduce((a, r) => a + r.matches.length, 0);

  const getFileExtColor = (name) => {
    const n = name.toLowerCase();
    if (n.endsWith('.js') || n.endsWith('.jsx')) return '#f7df1e';
    if (n.endsWith('.ts') || n.endsWith('.tsx')) return '#3178c6';
    if (n.endsWith('.css')) return '#264de4';
    if (n.endsWith('.html')) return '#e34f26';
    if (n.endsWith('.json')) return '#f5c06f';
    if (n.endsWith('.md')) return '#4f8cc9';
    if (n.endsWith('.py')) return '#4285f4';
    return 'var(--text-secondary)';
  };

  const highlightMatch = (text, q) => {
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark style={{ backgroundColor: 'rgba(255, 200, 0, 0.35)', color: 'inherit', borderRadius: '2px' }}>
          {text.slice(idx, idx + q.length)}
        </mark>
        {text.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--header-bg)', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <i className="codicon codicon-search" style={{ color: 'var(--accent-color)', fontSize: '20px' }} />
        <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--accent-color)', letterSpacing: '1px', textTransform: 'uppercase' }}>
          Buscar en Archivos
        </div>
      </div>

      {/* Search Inputs */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <i
            className={`codicon codicon-chevron-${showReplace ? 'down' : 'right'}`}
            onClick={() => setShowReplace(p => !p)}
            style={{ cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)', flexShrink: 0 }}
          />
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '5px 10px' }}>
            <i className="codicon codicon-search" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleSearch}
              placeholder="Buscar... (Enter)"
              style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '12px', outline: 'none' }}
            />
            {isLoading && <i className="codicon codicon-loading codicon-modifier-spin" style={{ fontSize: '12px', color: 'var(--accent-color)' }} />}
          </div>
        </div>

        {showReplace && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingLeft: '19px' }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '5px 10px' }}>
              <i className="codicon codicon-find-replace" style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                value={replace}
                onChange={e => setReplace(e.target.value)}
                placeholder="Reemplazar..."
                style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '12px', outline: 'none' }}
              />
            </div>
          </div>
        )}

        {results.length > 0 && (
          <div style={{ fontSize: '10px', color: 'var(--text-secondary)', paddingLeft: '19px' }}>
            {totalMatches} coincidencia{totalMatches !== 1 ? 's' : ''} en {results.length} archivo{results.length !== 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Results */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {results.length === 0 && !isLoading && query && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12px' }}>
            <i className="codicon codicon-search" style={{ fontSize: '28px', display: 'block', marginBottom: '8px', opacity: 0.3 }} />
            Sin resultados para "{query}"
          </div>
        )}
        {results.map((r) => {
          const isExpanded = expandedFiles[r.file] !== false; // default expanded
          return (
            <div key={r.file}>
              {/* File header */}
              <div
                onClick={() => toggleFile(r.file)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 12px', cursor: 'pointer', backgroundColor: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-color)', fontSize: '11px' }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}
              >
                <i className={`codicon codicon-chevron-${isExpanded ? 'down' : 'right'}`} style={{ fontSize: '12px', color: 'var(--text-secondary)' }} />
                <i className="codicon codicon-file" style={{ color: getFileExtColor(r.name), fontSize: '13px' }} />
                <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{r.name}</span>
                <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, direction: 'rtl', textAlign: 'left' }}>{r.file}</span>
                <span style={{ fontSize: '10px', backgroundColor: 'var(--accent-color)', color: '#151515', borderRadius: '8px', padding: '1px 6px', fontWeight: '700', flexShrink: 0 }}>{r.matches.length}</span>
              </div>

              {/* Matches */}
              {isExpanded && r.matches.map((m, mi) => (
                <div
                  key={mi}
                  style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '4px 12px 4px 32px', borderBottom: '1px solid var(--border-color)22', fontSize: '11px', cursor: 'pointer', fontFamily: 'Consolas, monospace' }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <span style={{ color: 'var(--text-secondary)', minWidth: '32px', textAlign: 'right', flexShrink: 0 }}>{m.line}</span>
                  <span style={{ color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {highlightMatch(m.text, query)}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SearchPanel;
