import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ background: '#1a0000', color: '#ff6b6b', padding: '40px', fontFamily: 'monospace', fontSize: '14px', height: '100vh', overflow: 'auto' }}>
          <h2 style={{ color: '#ff4444' }}>💥 React Error (Error Boundary)</h2>
          <pre style={{ whiteSpace: 'pre-wrap', marginTop: '20px', color: '#ffcccc' }}>
            {this.state.error.toString()}
            {'\n\n'}
            {this.state.error.stack}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
