import { useState } from 'react';

/** Vrai quand l'app tourne déjà depuis l'écran d'accueil (Android/desktop : display-mode standalone, fullscreen ou minimal-ui ; iOS : navigator.standalone). */
export function isInstalled(): boolean {
  const media =
    typeof window.matchMedia === 'function' &&
    ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches);
  return media || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Étapes d'installation sur iPhone (Safari) et Android (Chrome). */
export function InstallSteps() {
  return (
    <>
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
    </>
  );
}

/** Étapes pour ajouter l'app à l'écran d'accueil ; rien quand elle est déjà installée. */
export function InstallHelp() {
  if (isInstalled()) return null;
  return (
    <section className="sec" data-testid="aide-installation">
      <h2>Installer sur l’écran d’accueil</h2>
      <p>Une fois installée, l’app s’ouvre comme une application et fonctionne sans réseau.</p>
      <InstallSteps />
      <p className="note">
        Les données restent dans le téléphone, attachées à l’adresse de l’app. Sur iPhone, l’app installée peut
        avoir un stockage séparé de Safari : installe-la avant de créer tes sélections, ou fais une sauvegarde puis
        une restauration.
      </p>
    </section>
  );
}

/** Encadré masqué pour la visite en cours (jusqu'au prochain chargement de l'app). */
let installBoxHidden = false;

/**
 * Encadré discret de l'accueil, tant que l'app tourne dans le navigateur : les données d'un onglet
 * peuvent être effacées (Safari, après quelques jours sans visite) et ne suivent pas dans l'app installée.
 */
export function InstallBox() {
  const [hidden, setHidden] = useState(installBoxHidden);
  if (hidden || isInstalled()) return null;
  return (
    <section className="install-box" data-testid="encadre-installation" aria-label="Installer l’app">
      <p>
        <strong>Installe l’app sur l’écran d’accueil.</strong> Dans le navigateur, tes révisions peuvent être
        effacées au bout de quelques jours sans visite, et elles ne suivront pas dans l’app installée.
      </p>
      <details>
        <summary>Comment faire</summary>
        <InstallSteps />
      </details>
      <button
        type="button"
        className="btn btn-small"
        onClick={() => {
          installBoxHidden = true;
          setHidden(true);
        }}
      >
        Masquer
      </button>
    </section>
  );
}
