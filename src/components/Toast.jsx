import React, { useState, useEffect, useCallback } from 'react';

// Global toast queue
const listeners = [];
export const showToast = (message, type = 'success', duration = 2500) => {
  const id = Date.now();
  listeners.forEach(cb => cb({ id, message, type, duration }));
};

const ICONS = { success: 'codicon-check', error: 'codicon-error', info: 'codicon-info', warning: 'codicon-warning' };
const COLORS = {
  success: { bg: '#1a2e1a', border: '#4CAF50', icon: '#4CAF50' },
  error:   { bg: '#2e1a1a', border: '#F44336', icon: '#F44336' },
  info:    { bg: '#1a1e2e', border: '#4285f4', icon: '#4285f4' },
  warning: { bg: '#2e271a', border: '#fbbc05', icon: '#fbbc05' },
};

const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const cb = (toast) => {
      setToasts(prev => [...prev, toast]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== toast.id));
      }, toast.duration);
    };
    listeners.push(cb);
    return () => {
      const idx = listeners.indexOf(cb);
      if (idx > -1) listeners.splice(idx, 1);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: '48px',
      right: '16px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      pointerEvents: 'none'
    }}>
      {toasts.map(toast => {
        const colors = COLORS[toast.type] || COLORS.info;
        return (
          <div key={toast.id} style={{
            backgroundColor: colors.bg,
            border: `1px solid ${colors.border}`,
            borderRadius: '6px',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: `0 4px 20px rgba(0,0,0,0.4), 0 0 0 1px ${colors.border}22`,
            animation: 'slideInToast 0.2s ease-out',
            minWidth: '220px',
            maxWidth: '360px'
          }}>
            <i className={`codicon ${ICONS[toast.type] || ICONS.info}`} style={{ color: colors.icon, fontSize: '16px', flexShrink: 0 }} />
            <span style={{ fontSize: '12px', color: '#e0e0e5', fontWeight: '500', lineHeight: '1.4' }}>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;
