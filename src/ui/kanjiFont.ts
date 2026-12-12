import './kanjiFont.css';

/** Police des kanji et des mots japonais affichés en grand (liste, cartes). Les tracés interactifs sont des dessins, pas une police. */
export const KANJI_FONTS = [
  { id: 'mincho', label: 'Mincho (imprimé, par défaut)' },
  { id: 'gothic', label: 'Gothique (traits droits)' },
  { id: 'kyokasho', label: 'Manuel scolaire (proche de l’écriture à la main)' },
  { id: 'manuscrit', label: 'Manuscrit (stylo)' },
  { id: 'pinceau', label: 'Pinceau (calligraphie)' },
] as const;
export type KanjiFont = (typeof KANJI_FONTS)[number]['id'];
const KEY = 'kanji-font';
const DEFAULT: KanjiFont = 'mincho';

export function readKanjiFont(): KanjiFont {
  try {
    const v = localStorage.getItem(KEY);
    return KANJI_FONTS.some((f) => f.id === v) ? (v as KanjiFont) : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function applyKanjiFont(choice: KanjiFont = readKanjiFont()): void {
  const root = document.documentElement;
  if (choice === DEFAULT) root.removeAttribute('data-kanji-font');
  else root.setAttribute('data-kanji-font', choice);
}

export function saveKanjiFont(choice: KanjiFont): void {
  try {
    if (choice === DEFAULT) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Stockage indisponible : le choix vaut pour cette ouverture seulement.
  }
  applyKanjiFont(choice);
}
