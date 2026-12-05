import { parseDeck } from './csv';

/** Correction d'une entrée de la source : `from` devient `to` (identifiants `forme|lecture`). */
export interface WordCorrection {
  from: string;
  to: string;
  note?: string;
}

function splitId(id: unknown): { written: string; kana: string } | null {
  if (typeof id !== 'string') return null;
  const parts = id.split('|');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { written: parts[0], kana: parts[1] };
}

/** Valide le contenu de `content/word-corrections.json` ; lève une erreur explicite sinon. */
export function parseCorrections(data: unknown): WordCorrection[] {
  if (!Array.isArray(data)) throw new Error('word-corrections.json : un tableau est attendu');
  const seen = new Set<string>();
  return data.map((c, i) => {
    const from = splitId(c?.from);
    const to = splitId(c?.to);
    if (!from || !to)
      throw new Error(`word-corrections.json, entrée ${i} : « from » et « to » doivent être de la forme forme|lecture`);
    if (seen.has(c.from)) throw new Error(`word-corrections.json : « ${c.from} » corrigé deux fois`);
    seen.add(c.from);
    return { from: c.from, to: c.to, ...(typeof c.note === 'string' ? { note: c.note } : {}) };
  });
}

/** Applique les corrections à une ligne de deck : forme et lecture remplacées si l'identifiant correspond. */
export function correctRow<R extends { written: string; kana: string }>(
  row: R,
  byFrom: Map<string, WordCorrection>,
): { row: R; corrected: boolean } {
  const c = byFrom.get(`${row.written}|${row.kana}`);
  if (!c) return { row, corrected: false };
  const to = splitId(c.to)!;
  return { row: { ...row, written: to.written, kana: to.kana }, corrected: true };
}

/** Corrections dont le `from` n'apparaît dans aucun des decks fournis (source qui a changé). */
export function unmatchedCorrections(decks: string[], corrections: WordCorrection[]): string[] {
  const ids = new Set<string>();
  for (const d of decks) for (const r of parseDeck(d).rows) ids.add(`${r.written}|${r.kana}`);
  return corrections.filter((c) => !ids.has(c.from)).map((c) => c.from);
}
