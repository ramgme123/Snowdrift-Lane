import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const host = window.location.hostname;
  const isSecureWeb =
    (window.location.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1') &&
    host !== 'appassets.androidplatform.net';
  if (isSecureWeb) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}
