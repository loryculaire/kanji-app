import { registerSW } from 'virtual:pwa-register';

/** Seul écran où une nouvelle version peut s'appliquer : l'accueil (route vide), sans saisie en cours. */
export function isHomeRoute(hash: string): boolean {
  return hash === '' || hash === '#';
}

/**
 * Mises à jour de l'app. Une nouvelle version est téléchargée en arrière-plan puis attend (pas de
 * skipWaiting ni de clientsClaim, voir vite.config.ts). Elle est appliquée (activation puis rechargement)
 * seulement quand l'accueil est affiché : jamais pendant une séance, l'éditeur, les réglages ou la
 * sauvegarde. Les données sont dans IndexedDB, l'accueil n'a rien en cours : rien n'est perdu.
 *
 * Une app installée ramenée de l'arrière-plan ne navigue pas, donc le navigateur ne cherche pas de
 * nouvelle version de lui-même : on la cherche au démarrage et à chaque retour au premier plan.
 */
export function startUpdates(): void {
  let registration: ServiceWorkerRegistration | undefined;
  let waiting = false;
  let applying = false;

  const check = () => {
    // Hors ligne, la recherche échoue sans conséquence.
    registration?.update().catch(() => undefined);
  };
  const apply = () => {
    if (!waiting || applying || !isHomeRoute(location.hash)) return;
    applying = true;
    void updateSW(true);
  };

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      waiting = true;
      apply();
    },
    onRegisteredSW(_url, r) {
      registration = r;
      check();
    },
  });

  window.addEventListener('hashchange', apply);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    check();
    apply();
  });
}
