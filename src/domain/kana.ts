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

/** Saisie normalisée, ou null si elle est vide ou contient du latin. */
function usableInput(input: string): string | null {
  const v = toHiragana(input);
  return v === '' || hasLatin(v) ? null : v;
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
