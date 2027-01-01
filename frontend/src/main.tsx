import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { captureResetLink } from './auth/resetLink';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css';

// Before the router reads the address.
captureResetLink();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <App />
      </HashRouter>
    </ErrorBoundary>
  </StrictMode>,
);
