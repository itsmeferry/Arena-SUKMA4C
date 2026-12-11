import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {FirebaseErrorBoundary} from './components/FirebaseErrorBoundary.tsx';
import {PetRenderReview} from './components/PetRenderReview.tsx';
import './index.css';

const isPetRenderReview =
  typeof window !== 'undefined' &&
  window.location.pathname.split('/').filter(Boolean).join('/').toLowerCase() === 'pet-render-review';

createRoot(document.getElementById('root')!).render(
  <FirebaseErrorBoundary>
    {isPetRenderReview ? <PetRenderReview /> : <App />}
  </FirebaseErrorBoundary>,
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore service worker registration errors in restricted iframe/private modes
    });
  });
}
