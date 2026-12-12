import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './ui/screens/ErrorBoundary';
import { applyKanjiFont } from './ui/kanjiFont';
import { startTheme } from './ui/theme';
import { startUpdates } from './ui/updates';

// Recherche et application des nouvelles versions (seulement à l'accueil) : voir ui/updates.ts.
startTheme();
applyKanjiFont();
startUpdates();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
