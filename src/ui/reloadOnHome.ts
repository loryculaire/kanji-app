/** Seul écran où une nouvelle version peut s'appliquer : l'accueil (route vide), sans saisie en cours. */
export function isHomeRoute(hash: string): boolean {
  return hash === '' || hash === '#';
}

export interface ReloadTarget {
  location: { hash: string; reload: () => void };
  addEventListener: (type: 'hashchange', listener: () => void) => void;
  removeEventListener: (type: 'hashchange', listener: () => void) => void;
}

/**
 * Rappel `onNeedReload` de vite-plugin-pwa : la nouvelle version contrôle déjà la page. Recharge si
 * l'accueil est affiché ; sinon (second onglet en pleine séance, ou accueil quitté entre la demande
 * d'activation et la prise de contrôle), attend le prochain retour à l'accueil. Un seul rechargement.
 */
export function reloadOnHome(win: ReloadTarget = window): () => void {
  let scheduled = false;
  const reloadIfHome = () => {
    if (!isHomeRoute(win.location.hash)) return false;
    win.removeEventListener('hashchange', onHashChange);
    win.location.reload();
    return true;
  };
  const onHashChange = () => void reloadIfHome();
  return () => {
    if (scheduled) return;
    scheduled = true;
    if (!reloadIfHome()) win.addEventListener('hashchange', onHashChange);
  };
}
