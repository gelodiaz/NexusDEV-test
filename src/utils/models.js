// Static fallback models — these are used when no API key is configured
// or while the dynamic fetch is loading.
export const aiModels = [
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    tokens: '1M tokens',
    badges: [{ icon: 'codicon-zap', text: 'Más Rápido' }, { icon: 'codicon-device-camera', text: 'Visión' }, { icon: 'codicon-code', text: 'Código' }],
    color: '#fbbc05'
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    tokens: '1M tokens',
    badges: [{ icon: 'codicon-hubot', text: 'Razonamiento' }, { icon: 'codicon-device-camera', text: 'Visión' }, { icon: 'codicon-code', text: 'Código' }],
    color: '#4285f4'
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'Google',
    tokens: '1M tokens',
    badges: [{ icon: 'codicon-zap', text: 'Rápido' }, { icon: 'codicon-code', text: 'Código' }],
    color: '#34a853'
  },
  {
    id: 'deepseek-chat',
    name: 'DeepSeek V3',
    provider: 'DeepSeek',
    tokens: '64k tokens',
    badges: [{ icon: 'codicon-edit', text: 'Texto' }, { icon: 'codicon-zap', text: 'Rápido' }],
    color: '#2ea09b'
  },
  {
    id: 'deepseek-coder-v2',
    name: 'DeepSeek Coder V2',
    provider: 'DeepSeek',
    tokens: '128k tokens',
    badges: [{ icon: 'codicon-code', text: 'Código Experto' }],
    color: '#2ea09b'
  },
];

/**
 * Fetches available Gemini models from the Google API given a valid API key.
 * Returns an array of model objects compatible with our format, or null on failure.
 */
export async function fetchGeminiModels(apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/openai/models`,
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    // Filter to chat-compatible models and map them
    const models = (json.data || [])
      .filter(m => m.id && (m.id.includes('gemini') || m.id.includes('flash') || m.id.includes('pro')))
      .map(m => ({
        id: m.id,
        name: m.id
          .replace('models/', '')
          .replace(/-/g, ' ')
          .replace(/\b\w/g, c => c.toUpperCase()),
        provider: 'Google',
        tokens: m.context_window ? `${Math.round(m.context_window / 1000)}k tokens` : '?',
        badges: [{ icon: 'codicon-hubot', text: 'Gemini' }],
        color: '#4285f4'
      }));
    return models.length > 0 ? models : null;
  } catch {
    return null;
  }
}
