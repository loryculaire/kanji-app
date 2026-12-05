import type { Level } from '../../src/domain/types';

/** Analyse CSV (guillemets, guillemets doublés, retours à la ligne entre guillemets). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

/** Première forme (avant « ; »), sans parenthèses ni « ～ ». */
function cleanForm(s: string): string {
  return s
    .split(';')[0]
    .replace(/[(（][^)）]*[)）]/g, '')
    .replace(/[～〜~]/g, '')
    .trim();
}

export function parseDeck(text: string): {
  rows: { written: string; kana: string; en: string }[];
  skipped: number;
} {
  const [header, ...rows] = parseCsv(text);
  const col = (name: string) => header.indexOf(name);
  const [ie, ir, im] = [col('expression'), col('reading'), col('meaning')];
  const out: { written: string; kana: string; en: string }[] = [];
  let skipped = 0;
  for (const r of rows) {
    const written = cleanForm(r[ie] ?? '');
    const kana = cleanForm(r[ir] ?? '');
    if (!written || !kana) {
      skipped++;
      continue;
    }
    out.push({ written, kana, en: (r[im] ?? '').trim() });
  }
  return { rows: out, skipped };
}

export function parseDeckCsv(
  text: string,
  _level: Level,
): { written: string; kana: string; en: string }[] {
  return parseDeck(text).rows;
}

/** Kanji d'une forme écrite (U+4E00–U+9FFF, sans doublons) ; « 々 » n'en est pas un. */
export function kanjiOf(written: string): string[] {
  const out: string[] = [];
  for (const c of written) {
    if (c >= '一' && c <= '鿿' && !out.includes(c)) out.push(c);
  }
  return out;
}
