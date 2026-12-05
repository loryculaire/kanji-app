import { registerSW } from 'virtual:pwa-register';
import { isHomeRoute, reloadOnHome } from './reloadOnHome';

/**
 * Mises à jour de l'app. Une nouvelle version est téléchargée en arrière-plan puis attend (pas de
 * skipWaiting ni de clientsClaim, voir vite.config.ts). Elle est appliquée (activation puis rechargement)
 * seulement quand l'accueil est affiché : jamais pendant une séance, l'éditeur, les réglages ou la
 * sauvegarde. Les données sont dans IndexedDB, l'accueil n'a rien en cours : rien n'est perdu.
 *
 * L'activation touche tous les onglets de l'app : le rechargement qui suit n'a lieu, dans chacun, qu'à
 * l'accueil (un second onglet en pleine séance attend d'y revenir, voir reloadOnHome).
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
    onNeedReload: reloadOnHome(),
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
