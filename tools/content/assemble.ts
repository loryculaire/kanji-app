import type {
  FrFile,
  KanjiEntry,
  Level,
  LevelContent,
  SoloWord,
  WordEntry,
} from '../../src/domain/types';
import { correctRow, type WordCorrection } from './corrections';
import { kanjiOf, parseDeck } from './csv';

interface RawKanji {
  jlpt_new: number | null;
  jlpt_old?: number | null;
  meanings?: string[];
  readings_on?: string[];
  readings_kun?: string[];
}

export interface AssembleInput {
  kanjiData: unknown;
  decks: Record<number, string>;
  levels: Level[];
  fr: Record<number, FrFile>;
  /** Indique si les données de tracé existent pour un kanji (tout est présent par défaut). */
  hasStrokes?: (kanji: string) => boolean;
  /** Niveaux imposés par kanji, prioritaires sur la source. */
  levelOverrides?: Record<string, number>;
  /** Corrections de la source, appliquées avant le filtrage par kanji et le dédoublonnage. */
  corrections?: WordCorrection[];
}

export interface Report {
  missingFr: string[];
  missingStrokes: string[];
  /** Mots dont un kanji est d'un niveau JLPT non chargé. */
  blockedByLevel: string[];
  /** Mots dont un kanji n'a aucun niveau, même après repli. */
  blockedNoLevel: string[];
  /** Identifiants du fichier français absents du contenu. */
  unknownFr: string[];
  /** Lignes CSV écartées (forme ou lecture vide). */
  skippedRows: number;
  kanaOnly: number;
  solo: number;
  /** Lignes de deck réécrites par une correction de source. */
  corrected: number;
}

/** Sens anglais d'origine, par niveau, pour rédiger le français. */
export type Todo = Record<number, { kanji: Record<string, string[]>; words: Record<string, string> }>;

/**
 * La source donne à certains noms la lecture de leur verbe en する (運動 → うんどうする).
 * La forme écrite ne porte pas する : on le retire de la lecture.
 */
export function nounReading(written: string, kana: string): string {
  if (!kana.endsWith('する') || kana.length <= 2) return kana;
  return /[\u4e00-\u9fff々]$/.test(written) ? kana.slice(0, -2) : kana;
}

export function toKatakana(s: string): string {
  return s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

/** jlpt_new, sinon repli sans ambiguïté sur jlpt_old (4 -> 5, 3 -> 4) ; la surcharge prime. */
export function levelOf(c: string, k: RawKanji | undefined, overrides: Record<string, number> = {}): number | null {
  if (overrides[c] !== undefined) return overrides[c];
  if (!k) return null;
  if (k.jlpt_new != null) return k.jlpt_new;
  if (k.jlpt_old === 4) return 5;
  if (k.jlpt_old === 3) return 4;
  return null;
}

export function assemble(input: AssembleInput): { levels: LevelContent[]; report: Report; todo: Todo } {
  const hasStrokes = input.hasStrokes ?? (() => true);
  // Du plus facile (5) au plus difficile (1) : un mot prend le niveau de la première liste où il apparaît.
  const levels = [...input.levels].sort((a, b) => b - a);
  const frOf = (l: number): FrFile => input.fr[l] ?? { kanji: {}, words: {} };
  const report: Report = { missingFr: [], missingStrokes: [], blockedByLevel: [], blockedNoLevel: [], unknownFr: [], skippedRows: 0, kanaOnly: 0, solo: 0, corrected: 0 };
  const byFrom = new Map((input.corrections ?? []).map((c) => [c.from, c]));
  const todo: Todo = {};
  const content = new Map<number, LevelContent>();
  for (const l of levels) {
    content.set(l, { level: l, kanji: [], words: [] });
    todo[l] = { kanji: {}, words: {} };
  }

  // Kanji : par niveau, puis par point de code, pour un ordre stable.
  const raw = input.kanjiData as Record<string, RawKanji>;
  const overrides = input.levelOverrides ?? {};
  const levelByChar = new Map<string, number | null>();
  for (const c of new Set([...Object.keys(raw), ...Object.keys(overrides)]))
    levelByChar.set(c, levelOf(c, raw[c], overrides));
  const kanjiById = new Map<string, KanjiEntry>();
  for (const l of levels) {
    const chars = Object.keys(raw)
      .filter((c) => levelByChar.get(c) === l)
      .sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!);
    for (const c of chars) {
      const k = raw[c] ?? {};
      const fr = frOf(l).kanji[c] ?? [];
      const entry: KanjiEntry = {
        id: c,
        level: l,
        fr,
        on: (k.readings_on ?? []).map(toKatakana),
        kun: k.readings_kun ?? [],
        solo: [],
      };
      kanjiById.set(c, entry);
      content.get(l)!.kanji.push(entry);
      todo[l].kanji[c] = k.meanings ?? [];
      if (fr.length === 0) report.missingFr.push(c);
      if (!hasStrokes(c)) report.missingStrokes.push(c);
    }
  }

  // Mots.
  const seen = new Set<string>();
  for (const l of levels) {
    const deck = input.decks[l];
    if (deck === undefined) continue;
    const parsed = parseDeck(deck);
    report.skippedRows += parsed.skipped;
    for (const sourceRow of parsed.rows) {
      const { row: fixed, corrected } = correctRow(sourceRow, byFrom);
      if (corrected) report.corrected++;
      const row = { ...fixed, kana: nounReading(fixed.written, fixed.kana) };
      const id = `${row.written}|${row.kana}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const kanji = kanjiOf(row.written);
      if (kanji.length === 0) {
        report.kanaOnly++;
        continue;
      }
      if (!kanji.every((c) => kanjiById.has(c))) {
        const noLevel = kanji.some((c) => !kanjiById.has(c) && levelByChar.get(c) == null);
        (noLevel ? report.blockedNoLevel : report.blockedByLevel).push(id);
        continue;
      }
      const fr = frOf(l).words[id] ?? [];
      if (fr.length === 0) report.missingFr.push(id);
      todo[l].words[id] = row.en;
      if (row.written === kanji[0] && kanji.length === 1) {
        const solo: SoloWord = { kana: row.kana, fr };
        kanjiById.get(kanji[0])!.solo.push(solo);
        report.solo++;
        continue;
      }
      const word: WordEntry = { id, written: row.written, kana: row.kana, level: l, fr, kanji };
      content.get(l)!.words.push(word);
    }
  }

  const known = new Set<string>(kanjiById.keys());
  for (const l of levels) for (const id of Object.keys(todo[l].words)) known.add(id);
  for (const l of levels) {
    const f = frOf(l);
    for (const id of [...Object.keys(f.kanji), ...Object.keys(f.words)])
      if (!known.has(id)) report.unknownFr.push(`N${l} ${id}`);
  }

  return { levels: levels.map((l) => content.get(l)!), report, todo };
}
