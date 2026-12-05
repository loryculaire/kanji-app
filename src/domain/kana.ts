import type { KanjiEntry, WordEntry } from './types';

/** Katakana → hiragana, espaces retirés. */
export function toHiragana(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function hasLatin(s: string): boolean {
  return /[A-Za-z]/.test(s.normalize('NFKC'));
}

/** Vrai si la saisie contient un kanji (conversion validée par erreur, par exemple « 映画 »). */
export function hasKanji(s: string): boolean {
  return /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〇]/.test(s);
}

/** Saisie normalisée, ou null si elle est vide ou contient du latin. */
function usableInput(input: string): string | null {
  const v = toHiragana(input);
  return v === '' || hasLatin(v) || hasKanji(v) ? null : v;
}

function kunForms(kun: string): string[] {
  const clean = toHiragana(kun).replace(/-/g, '');
  const [stem, ending = ''] = clean.split('.');
  return ending ? [stem, stem + ending] : [stem];
}

export function kanjiReadingAccepts(k: KanjiEntry, input: string): boolean {
  const v = usableInput(input);
  if (v === null) return false;
  const accepted = [
    ...k.on.map(toHiragana),
    ...k.kun.flatMap(kunForms),
    ...k.solo.map((s) => toHiragana(s.kana)),
  ];
  return accepted.includes(v);
}

export function checkWordReading(
  w: WordEntry,
  input: string,
  allWords: WordEntry[],
): 'correct' | 'autre-lecture' | 'faux' {
  const v = usableInput(input);
  if (v === null) return 'faux';
  if (v === toHiragana(w.kana)) return 'correct';
  const other = allWords.some(
    (o) => o.id !== w.id && o.written === w.written && toHiragana(o.kana) === v,
  );
  return other ? 'autre-lecture' : 'faux';
}

/**
 * Lectures du kanji autres que celle saisie, écrites proprement (« うつす », sans point ni trait
 * d'union) ; les formes avec ou sans terminaison de la lecture saisie sont écartées.
 */
export function otherReadings(k: KanjiEntry, typed: string): string[] {
  const v = usableInput(typed);
  const out: string[] = [];
  const add = (shown: string, forms: string[]) => {
    if (v !== null && forms.includes(v)) return;
    if (!out.includes(shown)) out.push(shown);
  };
  for (const on of k.on) add(on, [toHiragana(on)]);
  for (const kun of k.kun) add(kun.replace(/[-.]/g, ''), kunForms(kun));
  return out;
}
