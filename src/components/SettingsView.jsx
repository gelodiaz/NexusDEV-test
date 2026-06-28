import React from 'react';

const SettingsView = ({ editorSettings, onEditorSettingsChange, onClose }) => {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)', height: '100%', overflow: 'auto' }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '24px 40px', 
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-secondary)',
        fontSize: '20px',
        fontWeight: 'bold',
        color: 'var(--text-primary)'
      }}>
        <div>Configuración General</div>
        <button 
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '4px'
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          <i className="codicon codicon-close" style={{ fontSize: '20px' }}></i>
        </button>
      </div>

      <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', width: '100%' }}>
        
        {/* Editor Settings */}
        <div className="animate-fade-in" style={{ marginBottom: '40px' }}>
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--accent-color)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <i className="codicon codicon-settings-gear" style={{ fontSize: '18px' }} />
            Editor
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', backgroundColor: 'var(--bg-secondary)', padding: '24px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Tamaño de letra (px)
              </label>
              <input 
                type="number" 
                value={editorSettings.fontSize} 
                onChange={e => onEditorSettingsChange({...editorSettings, fontSize: parseInt(e.target.value) || 14})}
                style={{ 
                  width: '100%', 
                  padding: '10px 12px', 
                  backgroundColor: 'var(--bg-tertiary)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '6px', 
                  color: 'var(--text-primary)',
                  outline: 'none',
                  fontSize: '13px'
                }}
              />
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                La fuente utilizada para el editor siempre será la predeterminada del sistema (Roboto Mono, Consolas o monospace).
              </div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
              <input 
                type="checkbox" 
                checked={editorSettings.autoSave !== false} // default true if undefined
                onChange={e => onEditorSettingsChange({...editorSettings, autoSave: e.target.checked})}
                id="autosave-check"
                style={{ cursor: 'pointer' }}
              />
              <label htmlFor="autosave-check" style={{ fontSize: '13px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                Autoguardado (al perder foco / 30s)
              </label>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input 
                type="checkbox" 
                checked={editorSettings.minimap !== false}
                onChange={e => onEditorSettingsChange({...editorSettings, minimap: e.target.checked})}
                id="minimap-check"
                style={{ cursor: 'pointer' }}
              />
              <label htmlFor="minimap-check" style={{ fontSize: '13px', cursor: 'pointer', color: 'var(--text-primary)' }}>
                Mostrar minimapa del editor
              </label>
            </div>
          </div>
        </div>

        {/* AI Configuration */}
        <div className="animate-fade-in">
          <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--accent-color)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <i className="codicon codicon-hubot" style={{ fontSize: '18px' }} />
            Inteligencia Artificial
          </div>
          
          <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '24px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Clave de API de Gemini (AI Studio)
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input 
                type="password" 
                defaultValue={localStorage.getItem('gemini_api_key') || ''} 
                onChange={e => {
                  localStorage.setItem('gemini_api_key', e.target.value.trim());
                }}
                id="api-key-input"
                placeholder="AIzaSy... / Bearer..."
                style={{ 
                  flex: 1, 
                  padding: '10px 12px', 
                  backgroundColor: 'var(--bg-tertiary)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: '6px', 
                  color: 'var(--text-primary)',
                  outline: 'none',
                  fontSize: '13px',
                  fontFamily: 'monospace'
                }}
              />
              <button
                onClick={(e) => {
                  const val = document.getElementById('api-key-input').value.trim();
                  localStorage.setItem('gemini_api_key', val);
                  const btn = e.currentTarget;
                  const originalText = btn.innerHTML;
                  btn.innerHTML = '<i class="codicon codicon-check"></i> Guardado';
                  btn.style.backgroundColor = '#4CAF50';
                  btn.style.color = 'white';
                  setTimeout(() => {
                    btn.innerHTML = originalText;
                    btn.style.backgroundColor = 'var(--bg-tertiary)';
                    btn.style.color = 'var(--text-primary)';
                  }, 2000);
                }}
                style={{
                  padding: '10px 16px',
                  backgroundColor: 'var(--bg-tertiary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s'
                }}
              >
                <i className="codicon codicon-save"></i> Guardar
              </button>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: '1.4' }}>
              Si no deseas iniciar sesión con Google OAuth, puedes ingresar tu API Key directamente. No se enviará a ningún servidor de terceros.
            </div>
          </div>
        </div>
        
      </div>
    </div>
  );
};

export default SettingsView;
