import React from 'react';
import { Book, Zap, Database, Image, Brain, Code } from 'lucide-react';
import { aiModels } from '../utils/models';

const AIGuidePanel = () => {
  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: 'var(--bg-primary)',
      display: 'flex',
      flexDirection: 'column',
      borderRight: '1px solid var(--border-color)',
      color: 'var(--text-primary)'
    }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--border-color)',
        fontSize: '11px',
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: '1px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        backgroundColor: 'var(--bg-secondary)'
      }}>
        <Book size={16} color="var(--accent-color)" />
        Guía de IA y Modelos
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* Token Explanation */}
        <section>
          <h3 style={{ fontSize: '13px', color: 'var(--accent-color)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Database size={14} /> ¿Qué es un Token?
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.5', margin: '0 0 8px 0' }}>
            Los modelos de IA no leen palabras, leen "tokens". Un token equivale aproximadamente a <b>4 caracteres</b> o <b>3/4 de una palabra</b> en inglés.
          </p>
          <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '10px', borderRadius: '6px', fontSize: '11px', border: '1px solid var(--border-color)' }}>
            <span style={{ color: '#e2c08d' }}>1,000 tokens</span> ≈ 750 palabras<br/>
            <span style={{ color: '#e2c08d' }}>128k tokens</span> ≈ Un libro de 300 páginas<br/>
            <span style={{ color: '#e2c08d' }}>1M tokens</span> ≈ 1 hora de video o 30,000 líneas de código
          </div>
          <p style={{ fontSize: '12px', color: '#ef4444', lineHeight: '1.5', margin: '8px 0 0 0', fontWeight: 'bold' }}>
            ⚠️ Error común: Si intentas enviar más código del que el "Límite de Contexto" (Tokens) permite, la IA fallará o alucinará.
          </p>
        </section>

        {/* Capabilities Glossary */}
        <section>
          <h3 style={{ fontSize: '13px', color: 'var(--accent-color)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap size={14} /> Glosario de Capacidades
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <Brain size={16} color="#c084fc" style={{ marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Reasoner (Razonador)</strong>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>El modelo usa "Cadena de Pensamiento" (Chain of Thought) antes de responder. Excelente para matemáticas y lógica compleja (ej. DeepSeek-R1).</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <Code size={16} color="#38bdf8" style={{ marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Code Expert</strong>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>Entrenado masivamente en repositorios de GitHub. Ideal para crear IDEs, autocompletado y refactorización.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <Image size={16} color="#fbbf24" style={{ marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Vision (Multimodal)</strong>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>Puedes enviarle imágenes (como capturas de UI) y te devolverá el código HTML/React correspondiente.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Model Registry */}
        <section>
          <h3 style={{ fontSize: '13px', color: 'var(--accent-color)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Book size={14} /> Catálogo de Modelos (Soportados)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {aiModels.map(model => (
              <div key={model.id} style={{ 
                backgroundColor: 'var(--bg-tertiary)', 
                padding: '10px', 
                borderRadius: '8px',
                border: '1px solid var(--border-color)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-primary)' }}>{model.name}</span>
                  <span style={{ fontSize: '10px', color: model.color, border: `1px solid ${model.color}`, padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                    {model.tokens}
                  </span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Proveedor: {model.provider}
                </div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {model.badges.map(badge => (
                    <span key={badge.text} style={{ fontSize: '9px', backgroundColor: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {badge.icon && <i className={`codicon ${badge.icon}`} />}
                      {badge.text}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
};

export default AIGuidePanel;
