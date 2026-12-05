import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { ErrorBoundary } from './ui/screens/ErrorBoundary';

// Une nouvelle version est téléchargée en arrière-plan puis attend (registerType « prompt », sans
// skipWaiting ni clientsClaim, voir vite.config.ts) : elle ne prend la main qu'au lancement suivant,
// une fois l'app fermée. Rien ne la force ici, donc jamais de rechargement au milieu d'une séance.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
