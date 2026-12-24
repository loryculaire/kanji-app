import './kanjiFont.css';

/** Police des kanji et des mots japonais affichés en grand (liste, cartes) et, sauf autre style choisi, des kanji à tracer. */
export const KANJI_FONTS = [
  { id: 'mincho', label: 'Mincho (imprimé, par défaut)' },
  { id: 'gothic', label: 'Gothique (traits droits)' },
  { id: 'arrondi', label: 'Arrondi (gothique aux bouts ronds)' },
  { id: 'kyokasho', label: 'Manuel scolaire (proche de l’écriture à la main)' },
  { id: 'manuscrit', label: 'Manuscrit (écriture courante)' },
  { id: 'pinceau', label: 'Calligraphie (au pinceau)' },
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

/** Dessin des kanji à tracer : la police choisie découpée en traits, les contours au pinceau d'origine, ou un trait d'épaisseur constante. */
export const STROKE_STYLES = [
  { id: 'police', label: 'Comme la police des kanji (par défaut)' },
  { id: 'pinceau', label: 'Pinceau' },
  { id: 'stylo', label: 'Stylo (trait fin)' },
  { id: 'feutre', label: 'Feutre (trait épais)' },
] as const;
export type StrokeStyle = (typeof STROKE_STYLES)[number]['id'];
/** Nouvelle clé : un style choisi quand la police ne changeait pas encore le tracé (« kanji-stroke-style ») ne doit pas la masquer. */
const STROKE_KEY = 'kanji-trace-style';
const DEFAULT_STROKE: StrokeStyle = 'police';

export function readStrokeStyle(): StrokeStyle {
  try {
    const v = localStorage.getItem(STROKE_KEY);
    return STROKE_STYLES.some((s) => s.id === v) ? (v as StrokeStyle) : DEFAULT_STROKE;
  } catch {
    return DEFAULT_STROKE;
  }
}

export function saveStrokeStyle(choice: StrokeStyle): void {
  try {
    if (choice === DEFAULT_STROKE) localStorage.removeItem(STROKE_KEY);
    else localStorage.setItem(STROKE_KEY, choice);
  } catch {
    // Stockage indisponible : le choix n'est pas gardé.
  }
}
