import React, { useState } from 'react';
import { Send, Mic, Sparkles } from 'lucide-react';
import SecurityAlert from './SecurityAlert';
import DiffModal from './DiffModal';
import { aiModels, fetchGeminiModels } from '../utils/models';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

const ChatPane = () => {
  const [messages, setMessages] = useState([]);
  const [chatId, setChatId] = useState(Date.now().toString());
  const [input, setInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [contextFiles, setContextFiles] = useState([]);
  const [pendingAlerts, setPendingAlerts] = useState([]);
  const [activeDiffRequest, setActiveDiffRequest] = useState(null);
  const [streamingMessage, setStreamingMessage] = useState('');
  
  // @-Mentions states
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionResults, setMentionResults] = useState([]);
  const [mentionIndex, setMentionIndex] = useState(0);

  const [autoApproveAll, setAutoApproveAll] = useState(false);

  // History state
  const [sessions, setSessions] = useState([]);
  const [showHistoryMenu, setShowHistoryMenu] = useState(false);
  
  const messagesEndRef = React.useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);
  
  const [selectedModel, setSelectedModel] = useState(aiModels[0]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(!!localStorage.getItem('gemini_api_key'));
  const [availableModels, setAvailableModels] = useState(aiModels);

  React.useEffect(() => {
    const savedModelId = localStorage.getItem('ai_model');
    if (savedModelId) {
      const found = availableModels.find(m => m.id === savedModelId);
      if (found) setSelectedModel(found);
    }
    
    // Poll for API key changes and fetch models if it exists
    const checkApiKeyAndModels = async () => {
      const key = localStorage.getItem('gemini_api_key');
      const currentHasKey = !!key;
      setHasApiKey(currentHasKey);
      
      if (currentHasKey) {
        // If we haven't fetched dynamic models yet (or just relying on static)
        const dynamicModels = await fetchGeminiModels(key);
        if (dynamicModels && dynamicModels.length > 0) {
          setAvailableModels(dynamicModels);
          // Update selected model if current is not in the dynamic list
          const saved = localStorage.getItem('ai_model');
          const found = dynamicModels.find(m => m.id === saved);
          if (found) {
            setSelectedModel(found);
          } else if (!dynamicModels.find(m => m.id === selectedModel.id)) {
            setSelectedModel(dynamicModels[0]);
            localStorage.setItem('ai_model', dynamicModels[0].id);
          }
        }
      } else {
        setAvailableModels(aiModels); // fallback to static if key is removed
      }
    };
    
    checkApiKeyAndModels();

    const interval = setInterval(() => {
      checkApiKeyAndModels();
    }, 5000); // Check every 5s instead of 2s to not spam the API

    const handleExplainCode = (e) => {
      const codeToExplain = e.detail;
      setInput(`Explícame paso a paso este código:\n\n\`\`\`\n${codeToExplain}\n\`\`\``);
      // Automatically focus or send it depending on preference, but putting it in input is safest.
    };

    document.addEventListener('ai-explain', handleExplainCode);

    return () => {
      document.removeEventListener('ai-explain', handleExplainCode);
      clearInterval(interval);
    };
  }, []);

  React.useEffect(() => {
    if (window.electronAPI) {
      if (window.electronAPI.onAiConfirmationRequest) {
        window.electronAPI.onAiConfirmationRequest((data) => {
          if (autoApproveAll) {
            window.electronAPI.sendAiConfirmationResponse(data.id, true);
          } else {
            setPendingAlerts(prev => [...prev, data]);
          }
        });
      }
      if (window.electronAPI.onAiStreamChunk) {
        window.electronAPI.onAiStreamChunk((chunk) => {
          setStreamingMessage(prev => prev + chunk);
        });
      }
    }
  }, [autoApproveAll]);

  React.useEffect(() => {
    // Load initial sessions from localStorage
    const saved = localStorage.getItem('ai_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          
          // Load most recent session
          const mostRecent = parsed[0];
          setMessages(mostRecent.messages);
          setChatId(mostRecent.id);
        } else {
          setMessages([{ role: 'ai', text: '¡Hola! Soy tu asistente de IA. ¿Cómo puedo ayudarte a programar hoy?', timestamp: Date.now() }]);
        }
      } catch(e) {
        setMessages([{ role: 'ai', text: '¡Hola! Soy tu asistente de IA. ¿Cómo puedo ayudarte a programar hoy?', timestamp: Date.now() }]);
      }
    } else {
      setMessages([{ role: 'ai', text: '¡Hola! Soy tu asistente de IA. ¿Cómo puedo ayudarte a programar hoy?', timestamp: Date.now() }]);
    }
  }, []);

  React.useEffect(() => {
    if (messages.length > 0) {
      setSessions(prevSessions => {
        const existingSessionIndex = prevSessions.findIndex(s => s.id === chatId);
        let updatedSessions = [...prevSessions];
        
        const title = messages.length > 1 && messages[1].role === 'user' 
          ? messages[1].text.split(' ').slice(0, 5).join(' ') + '...'
          : 'Nuevo chat';

        if (existingSessionIndex >= 0) {
          updatedSessions[existingSessionIndex] = {
            ...updatedSessions[existingSessionIndex],
            messages,
            updatedAt: Date.now(),
            title: updatedSessions[existingSessionIndex].title === 'Nuevo chat' ? title : updatedSessions[existingSessionIndex].title
          };
        } else {
          updatedSessions.unshift({
            id: chatId,
            title,
            messages,
            updatedAt: Date.now()
          });
        }
        
        updatedSessions.sort((a, b) => b.updatedAt - a.updatedAt);
        localStorage.setItem('ai_sessions', JSON.stringify(updatedSessions));
        return updatedSessions;
      });
    }
  }, [messages, chatId]);

  const handleLoadSession = (sessionId) => {
    const sessionToLoad = sessions.find(s => s.id === sessionId);
    if (sessionToLoad) {
      setChatId(sessionToLoad.id);
      setMessages(sessionToLoad.messages);
      setPendingAlerts([]);
      setStreamingMessage('');
      setAutoApproveAll(false);
      setShowHistoryMenu(false);
    }
  };

  const handleNewChat = () => {
    setChatId(Date.now().toString());
    setMessages([{ role: 'ai', text: '¡Hola! Nueva conversación iniciada. ¿En qué te ayudo?' }]);
    setPendingAlerts([]);
    setStreamingMessage('');
    setAutoApproveAll(false);
  };

  const handleAlertRespond = (id, approved, alwaysAllow = false) => {
    if (window.electronAPI) {
      if (alwaysAllow) {
        setAutoApproveAll(true);
      }
      window.electronAPI.sendAiConfirmationResponse(id, approved);
      setTimeout(() => {
        setPendingAlerts(prev => prev.filter(a => a.id !== id));
      }, 500); // Give component time to show "Procesado" state
    }
  };

  const handleReviewChanges = (request) => {
    setActiveDiffRequest(request);
  };

  const handleDiffAccept = () => {
    if (activeDiffRequest) {
      handleAlertRespond(activeDiffRequest.id, true);
      setActiveDiffRequest(null);
    }
  };

  const handleDiffReject = () => {
    if (activeDiffRequest) {
      handleAlertRespond(activeDiffRequest.id, false);
      setActiveDiffRequest(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const dataStr = e.dataTransfer.getData('application/json');
      if (dataStr) {
        const data = JSON.parse(dataStr);
        if (data.type === 'file' && !contextFiles.find(f => f.path === data.path)) {
          setContextFiles([...contextFiles, data]);
        }
      }
    } catch (err) {
      console.error("Drop error:", err);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMsg = input;
    setMessages(prev => [...prev, { role: 'user', text: userMsg, timestamp: Date.now() }]);
    setInput('');
    setIsLoading(true);
    setStreamingMessage('');
    
    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) {
      setMessages(prev => [...prev, { role: 'ai', text: '⚠️ No he encontrado tu API Key. Por favor, haz clic en el icono de Configuración (⚙️) para agregarla.', timestamp: Date.now() }]);
      setIsLoading(false);
      return;
    }

    try {
      let defaultEndpoint = 'http://localhost:1234/v1';
      if (selectedModel.provider === 'Google') defaultEndpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/';
      if (selectedModel.provider === 'DeepSeek') defaultEndpoint = 'https://api.deepseek.com/v1';

      const config = {
        endpoint: localStorage.getItem('ai_endpoint') || defaultEndpoint,
        apiKey: apiKey,
        model: selectedModel.id
      };

      let finalPrompt = userMsg;
      if (contextFiles.length > 0) {
        let contextText = '\n\nArchivos de contexto adjuntos:\n';
        for (const f of contextFiles) {
          if (window.electronAPI) {
            const res = await window.electronAPI.readFile(f.path);
            if (res && !res.error && !res.isImage && !res.isPdf) {
               contextText += `--- Archivo: ${f.name} ---\n${res.data}\n\n`;
            }
          }
        }
        finalPrompt += contextText;
      }

      if (window.electronAPI) {
        const response = await window.electronAPI.askAi(finalPrompt, config, messages);
        if (response.success) {
          setMessages(prev => [...prev, { role: 'ai', text: response.text, timestamp: Date.now() }]);
          setStreamingMessage('');
        } else {
          setMessages(prev => [...prev, { role: 'ai', text: `❌ Error del Orquestador: ${response.message}`, timestamp: Date.now() }]);
          setStreamingMessage('');
        }
      } else {
        setMessages(prev => [...prev, { role: 'ai', text: `❌ Error: No se encontró electronAPI.`, timestamp: Date.now() }]);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'ai', text: '❌ Ocurrió un error de red al procesar tu solicitud.', timestamp: Date.now() }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = async (e) => {
    const val = e.target.value;
    setInput(val);

    const match = val.match(/@([\w.-]*)$/);
    if (match) {
      setShowMentionMenu(true);
      const query = match[1];
      setMentionQuery(query);
      if (window.electronAPI) {
        const results = await window.electronAPI.searchFiles(query);
        setMentionResults(results);
        setMentionIndex(0);
      }
    } else {
      setShowMentionMenu(false);
    }
  };

  const addMentionContext = (file) => {
    // Replace the @query with empty space
    const newVal = input.replace(/@([\w.-]*)$/, '');
    setInput(newVal);
    setShowMentionMenu(false);
    
    // Add file if not exists
    if (!contextFiles.find(f => f.path === file.path)) {
      setContextFiles(prev => [...prev, file]);
    }
  };

  const handleKeyDown = (e) => {
    if (showMentionMenu) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex(prev => (prev < mentionResults.length - 1 ? prev + 1 : prev));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex(prev => (prev > 0 ? prev - 1 : prev));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (mentionResults[mentionIndex]) {
          addMentionContext(mentionResults[mentionIndex]);
        }
        return;
      }
      if (e.key === 'Escape') {
        setShowMentionMenu(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleRecording = () => {
    setIsRecording(!isRecording);
    // In a real app, integrate Web Speech API or MediaRecorder here
  };

  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: 'var(--bg-secondary)',
      borderLeft: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      boxShadow: '-4px 0 15px rgba(0,0,0,0.1)',
      WebkitAppRegion: 'no-drag',
      position: 'relative'
    }}
    onDragOver={handleDragOver}
    onDragLeave={handleDragLeave}
    onDrop={handleDrop}
    >
      {/* Premium Panel Title — always first */}
      <div style={{
        padding: '12px 20px',
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: 'var(--header-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        flexShrink: 0
      }}>
        <i className="codicon codicon-sparkle" style={{ color: 'var(--accent-color)', fontSize: '20px' }} />
        <div style={{
          fontSize: '11px',
          fontWeight: '600',
          color: 'var(--accent-color)',
          letterSpacing: '1px',
          textTransform: 'uppercase'
        }}>
          Asistente de IA
        </div>
      </div>
      {/* Drop Zone Overlay */}
      {isDragOver && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(255, 215, 0, 0.05)',
          border: '2px dashed var(--accent-color)',
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(2px)'
        }}>
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            padding: '16px 24px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
            border: '1px solid var(--accent-color)'
          }}>
            <Sparkles size={24} color="var(--accent-color)" />
            <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>Agregar al contexto de IA</span>
          </div>
        </div>
      )}
      {/* Header with Tool Icons */}
      <div style={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        WebkitAppRegion: 'drag' // Drag region
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', WebkitAppRegion: 'no-drag', position: 'relative' }}>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', WebkitAppRegion: 'no-drag', position: 'relative' }}>
          <i className="codicon codicon-add" 
             onClick={handleNewChat}
             style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '16px' }} title="Nuevo chat"
             onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
          
          <div style={{ position: 'relative' }}>
            <i className="codicon codicon-history" 
               onClick={() => setShowHistoryMenu(!showHistoryMenu)}
               style={{ cursor: 'pointer', color: showHistoryMenu ? 'var(--text-primary)' : 'var(--text-secondary)', fontSize: '16px' }} title="Historial"
               onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = showHistoryMenu ? 'var(--text-primary)' : 'var(--text-secondary)'} />
            
            {showHistoryMenu && (
              <div style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '12px',
                width: '280px',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
                zIndex: 200,
                maxHeight: '400px',
                overflowY: 'auto',
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-secondary)' }}>
                  <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-primary)' }}>HISTORIAL DE CHATS</span>
                  <i className="codicon codicon-close" style={{ cursor: 'pointer', fontSize: '12px', color: 'var(--text-secondary)' }} onClick={() => setShowHistoryMenu(false)} />
                </div>
                {sessions.length === 0 ? (
                  <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12px' }}>
                    No hay chats guardados
                  </div>
                ) : (
                  sessions.map(session => (
                    <div
                      key={session.id}
                      onClick={() => handleLoadSession(session.id)}
                      style={{
                        padding: '10px 12px',
                        borderBottom: '1px solid var(--border-color)',
                        cursor: 'pointer',
                        backgroundColor: session.id === chatId ? 'var(--bg-tertiary)' : 'transparent',
                        borderLeft: session.id === chatId ? '2px solid var(--accent-color)' : '2px solid transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                      onMouseEnter={e => { if(session.id !== chatId) e.currentTarget.style.backgroundColor = 'var(--bg-secondary)' }}
                      onMouseLeave={e => { if(session.id !== chatId) e.currentTarget.style.backgroundColor = 'transparent' }}
                    >
                      <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {session.title || 'Chat sin título'}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                        {new Date(session.updatedAt).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <i className="codicon codicon-close" style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: '16px', marginLeft: '4px' }} title="Cerrar panel"
             onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'} />
        </div>
      </div>

      {/* Messages Area */}
      <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
            backgroundColor: msg.role === 'user' ? 'var(--bg-tertiary)' : 'transparent',
            color: 'var(--text-primary)',
            padding: msg.role === 'user' ? '8px 14px' : '4px 0',
            borderRadius: msg.role === 'user' ? '12px' : '0',
            fontSize: '13px',
            lineHeight: '1.6',
            fontWeight: msg.role === 'user' ? '500' : '400',
            display: 'flex',
            flexDirection: 'column',
            marginBottom: '12px',
            maxWidth: msg.role === 'user' ? '85%' : '100%',
            border: msg.role === 'user' ? '1px solid var(--border-color)' : 'none'
          }}>
            <div style={{ paddingBottom: '4px' }}>
            {msg.role === 'user' ? (
              msg.text
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({node, inline, className, children, ...props}) {
                    const match = /language-(\w+)/.exec(className || '')
                    return !inline && match ? (
                      <div style={{ position: 'relative', marginTop: '8px', marginBottom: '8px' }}>
                        <div style={{
                          backgroundColor: '#1e1e1e',
                          color: '#858585',
                          padding: '4px 8px',
                          fontSize: '10px',
                          borderTopLeftRadius: '6px',
                          borderTopRightRadius: '6px',
                          borderBottom: '1px solid #333',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}>
                          <span>{match[1]}</span>
                          <i 
                            className="codicon codicon-copy" 
                            style={{ cursor: 'pointer' }}
                            onClick={() => navigator.clipboard.writeText(String(children).replace(/\n$/, ''))}
                            title="Copiar código"
                          />
                        </div>
                        <SyntaxHighlighter
                          {...props}
                          children={String(children).replace(/\n$/, '')}
                          style={vscDarkPlus}
                          language={match[1]}
                          PreTag="div"
                          customStyle={{ margin: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '6px', borderBottomRightRadius: '6px', fontSize: '11px', background: '#1e1e1e' }}
                        />
                      </div>
                    ) : (
                      <code {...props} className={className} style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px', fontSize: '11px' }}>
                        {children}
                      </code>
                    )
                  }
                }}
              >
                {msg.text}
              </ReactMarkdown>
            )}
            </div>
            {msg.editedFiles && msg.editedFiles.length > 0 && (
              <div style={{
                fontSize: '10px',
                marginTop: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                  <span style={{ 
                    backgroundColor: 'rgba(115, 201, 145, 0.15)', 
                    color: '#73c991', 
                    padding: '2px 6px', 
                    borderRadius: '10px', 
                    fontSize: '9px',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginLeft: '4px'
                  }}>
                    <i className="codicon codicon-git-commit" style={{ fontSize: '10px' }} />
                    {msg.editedFiles.length} arc. editados
                  </span>
              </div>
            )}
          </div>
        ))}
        {streamingMessage && (
          <div style={{
            alignSelf: 'flex-start',
            maxWidth: '85%',
            backgroundColor: 'var(--bg-tertiary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            padding: '8px 12px',
            borderRadius: '8px',
            borderBottomLeftRadius: '2px',
            fontSize: '12px',
            lineHeight: '1.5',
            boxShadow: '0 2px 5px rgba(0,0,0,0.1)'
          }}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({node, inline, className, children, ...props}) {
                  const match = /language-(\w+)/.exec(className || '')
                  return !inline && match ? (
                    <SyntaxHighlighter
                      {...props}
                      children={String(children).replace(/\n$/, '')}
                      style={vscDarkPlus}
                      language={match[1]}
                      PreTag="div"
                      customStyle={{ margin: 0, borderRadius: '6px', fontSize: '11px', background: '#1e1e1e' }}
                    />
                  ) : (
                    <code {...props} className={className} style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px', fontSize: '11px' }}>
                      {children}
                    </code>
                  )
                }
              }}
            >
              {streamingMessage}
            </ReactMarkdown>
          </div>
        )}
        {pendingAlerts.map(alert => (
          <SecurityAlert key={alert.id} request={alert} onRespond={handleAlertRespond} onReviewChanges={handleReviewChanges} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>

        {/* Context Files */}
        {contextFiles.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
            {contextFiles.map((f, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-tertiary)', padding: '3px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <i className="codicon codicon-file" style={{ marginRight: '5px', fontSize: '11px', color: 'var(--accent-color)' }} />
                <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <i className="codicon codicon-close" style={{ marginLeft: '5px', cursor: 'pointer', fontSize: '11px' }} onClick={() => setContextFiles(contextFiles.filter(cf => cf.path !== f.path))} />
              </div>
            ))}
          </div>
        )}

        {/* Mention Menu */}
        <div style={{ position: 'relative' }}>
          {showMentionMenu && mentionResults.length > 0 && (
            <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: '4px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.5)', zIndex: 200, maxHeight: '200px', overflowY: 'auto', minWidth: '200px' }}>
              {mentionResults.map((result, idx) => (
                <div
                  key={result.path}
                  onClick={() => addMentionContext(result)}
                  style={{ padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: idx === mentionIndex ? 'var(--bg-tertiary)' : 'transparent', borderLeft: idx === mentionIndex ? '2px solid var(--accent-color)' : '2px solid transparent' }}
                  onMouseEnter={() => setMentionIndex(idx)}
                >
                  <i className="codicon codicon-file" style={{ color: 'var(--accent-color)', fontSize: '14px' }} />
                  <span style={{ fontSize: '11px', color: 'var(--text-primary)' }}>{result.name}</span>
                </div>
              ))}
            </div>
          )}

          {/* Input Card */}
          <div style={{ display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-tertiary)', borderRadius: '12px', border: '1px solid var(--border-color)', transition: 'border-color 0.2s, box-shadow 0.2s' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent-color)'; e.currentTarget.style.boxShadow = 'var(--accent-glow)'; }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--border-color)'; e.currentTarget.style.boxShadow = 'none'; }}
          >
            {/* Textarea row */}
            <div style={{ display: 'flex', alignItems: 'flex-start', padding: '10px 12px 0 12px' }}>
              <textarea
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Pregúntale a NexusDEV, usa / para skills o @ para archivos..."
                style={{ flex: 1, backgroundColor: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '13px', resize: 'none', height: '40px', minHeight: '40px', outline: 'none', fontFamily: 'inherit', lineHeight: '1.5' }}
              />
            </div>

            {/* Bottom bar: model selector + buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px 8px 12px' }}>
              <div style={{ position: 'relative' }}>
                <div
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', padding: '4px 8px', borderRadius: '6px', color: 'var(--text-secondary)', fontSize: '11px', fontWeight: '500', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--text-secondary)'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border-color)'; }}
                >
                  <Sparkles size={12} color="currentColor" />
                  <span>{hasApiKey ? selectedModel.name : 'Configurar API Key'}</span>
                  <i className="codicon codicon-chevron-up" style={{ fontSize: '10px' }} />
                </div>

                {isDropdownOpen && (
                  <>
                    <div
                      style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99 }}
                      onClick={() => setIsDropdownOpen(false)}
                    />
                    <div style={{
                      position: 'absolute', bottom: '100%', left: 0, marginBottom: '8px',
                      width: '280px', backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)', borderRadius: '8px',
                      boxShadow: '0 -4px 20px rgba(0,0,0,0.4)', zIndex: 100,
                      padding: '6px', animation: 'fadeIn 0.2s ease-out',
                      maxHeight: '300px', overflowY: 'auto'
                    }}>
                      {!hasApiKey ? (
                      <div style={{ padding: '16px', textAlign: 'center' }}>
                        <i className="codicon codicon-key" style={{ fontSize: '28px', color: '#F44336', display: 'block', marginBottom: '8px' }} />
                        <div style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: '600', marginBottom: '6px' }}>Sin API Key configurada</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>Ingresa tu API Key en Configuración para poder usar los modelos.</div>
                        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', borderTop: '1px solid var(--border-color)', paddingTop: '10px', marginTop: '4px' }}>
                          Modelos disponibles una vez configurado:
                        </div>
                        {availableModels.map(model => (
                          <div key={model.id} style={{ padding: '6px 8px', display: 'flex', alignItems: 'center', gap: '8px', opacity: 0.4, pointerEvents: 'none' }}>
                            <i className={`codicon ${model.badges[0]?.icon || 'codicon-sparkle'}`} style={{ fontSize: '13px', color: 'var(--text-secondary)' }} />
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{model.name}</span>
                            <i className="codicon codicon-lock" style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: 'auto' }} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div style={{ padding: '6px 12px', fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 'bold' }}>
                          Selecciona el Modelo
                        </div>
                        {availableModels.map(model => (
                          <div
                            key={model.id}
                            onClick={() => {
                              setSelectedModel(model);
                              localStorage.setItem('ai_model', model.id);
                              setIsDropdownOpen(false);
                            }}
                            style={{
                              padding: '8px 12px', borderRadius: '6px', cursor: 'pointer',
                              backgroundColor: selectedModel.id === model.id ? 'var(--bg-tertiary)' : 'transparent',
                              display: 'flex', flexDirection: 'column', gap: '4px',
                            }}
                            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = selectedModel.id === model.id ? 'var(--bg-tertiary)' : 'transparent'}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>{model.name}</span>
                              <span style={{ fontSize: '10px', color: model.color, border: `1px solid ${model.color}`, padding: '1px 4px', borderRadius: '4px' }}>{model.tokens}</span>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                              {model.badges.map(badge => (
                                <span key={badge.text} style={{ fontSize: '10px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', padding: '3px 8px', borderRadius: '12px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <i className={`codicon ${badge.icon}`} style={{ fontSize: '10px', color: 'var(--accent-color)' }} />
                                  {badge.text}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={toggleRecording}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: isRecording ? '#ff5858' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', transition: 'all 0.2s' }}
                  onMouseEnter={e => { if(!isRecording) e.currentTarget.style.backgroundColor = 'var(--bg-secondary)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                  onMouseLeave={e => { if(!isRecording) e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = isRecording ? '#ff5858' : 'var(--text-secondary)'; }}
                  title="Dictar por voz"
                >
                  <Mic size={14} />
                </button>

                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  style={{ backgroundColor: input.trim() && !isLoading ? 'var(--text-primary)' : 'var(--bg-secondary)', color: input.trim() && !isLoading ? 'var(--bg-primary)' : 'var(--text-secondary)', border: 'none', borderRadius: '50%', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: input.trim() && !isLoading ? 'pointer' : 'not-allowed', transition: 'all 0.2s', flexShrink: 0 }}
                  title="Enviar (Enter)"
                >
                  <i className="codicon codicon-arrow-up" style={{ fontSize: '16px' }} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {activeDiffRequest && (
        <DiffModal 
          oldContent={activeDiffRequest.details.oldContent}
          newContent={activeDiffRequest.details.newContent}
          fileName={activeDiffRequest.details.path}
          onAccept={handleDiffAccept}
          onReject={handleDiffReject}
        />
      )}
    </div>
  );
};

export default ChatPane;
