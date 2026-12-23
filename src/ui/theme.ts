import './theme.css';

export type ThemeChoice = 'auto' | 'light' | 'dark';
const KEY = 'kanji-theme';

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

const listeners = new Set<() => void>();

/**
 * Prévient quand les couleurs du thème ont pu changer (réglage, ou téléphone qui passe en clair ou en sombre).
 * Pour les dessins hors CSS, qui gardent sinon leur couleur de départ. Renvoie la fonction de désabonnement.
 */
export function onThemeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Applique le thème au document et tient la couleur de la barre du navigateur à jour. */
export function applyTheme(choice: ThemeChoice = readTheme()): void {
  const root = document.documentElement;
  if (choice === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cssVar('--paper'));
  for (const listener of listeners) listener();
}

export function saveTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Stockage indisponible : le thème vaut pour cette ouverture seulement.
  }
  applyTheme(choice);
}

/** Valeur d'une couleur du thème courant (pour les dessins hors CSS : canevas, hanzi-writer). */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Suit le thème du système tant que le choix est « automatique ». */
export function startTheme(): void {
  applyTheme();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
}

/** Couleur du thème en `rgba(…)`, avec transparence (hanzi-writer ne lit pas les hex à 8 chiffres). */
export function cssVarAlpha(name: string, alpha: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(cssVar(name));
  if (!m) return `rgba(178,58,42,${alpha})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${alpha})`;
}
