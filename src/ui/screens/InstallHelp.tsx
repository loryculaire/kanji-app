/** Vrai quand l'app tourne déjà depuis l'écran d'accueil (Android/desktop : display-mode standalone, fullscreen ou minimal-ui ; iOS : navigator.standalone). */
export function isInstalled(): boolean {
  const media =
    typeof window.matchMedia === 'function' &&
    ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches);
  return media || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Étapes pour ajouter l'app à l'écran d'accueil ; rien quand elle est déjà installée. */
export function InstallHelp() {
  if (isInstalled()) return null;
  return (
    <section className="sec" data-testid="aide-installation">
      <h2>Installer sur l’écran d’accueil</h2>
      <p>Une fois installée, l’app s’ouvre comme une application et fonctionne sans réseau.</p>
      <h3>iPhone (Safari)</h3>
      <ol>
        <li>Ouvre le lien de l’app dans Safari.</li>
        <li>Touche le bouton Partager (le carré avec une flèche vers le haut).</li>
        <li>Fais défiler la liste, puis touche « Sur l’écran d’accueil ».</li>
        <li>Touche « Ajouter ».</li>
      </ol>
      <h3>Android (Chrome)</h3>
      <ol>
        <li>Ouvre le lien de l’app dans Chrome.</li>
        <li>Touche le menu (les trois points en haut à droite).</li>
        <li>Touche « Installer l’application » (ou « Ajouter à l’écran d’accueil »).</li>
        <li>Confirme.</li>
      </ol>
      <p className="note">
        Les données restent dans le téléphone, attachées à l’adresse de l’app. Sur iPhone, l’app installée peut
        avoir un stockage séparé de Safari : installe-la avant de créer tes sélections, ou fais une sauvegarde puis
        une restauration.
      </p>
    </section>
  );
}
