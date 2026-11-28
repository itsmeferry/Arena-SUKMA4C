import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {FirebaseErrorBoundary} from './components/FirebaseErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseErrorBoundary>
    <App />
  </FirebaseErrorBoundary>,
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore service worker registration errors in restricted iframe/private modes
    });
  });
}
