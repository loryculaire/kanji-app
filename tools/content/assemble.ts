import type {
  FrFile,
  KanjiEntry,
  Level,
  LevelContent,
  SoloWord,
  WordEntry,
} from '../../src/domain/types';
import { kanjiOf, parseDeckCsv } from './csv';

interface RawKanji {
  jlpt_new: number | null;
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
}

export interface Report {
  missingFr: string[];
  missingStrokes: string[];
  blockedWords: string[];
  kanaOnly: number;
  solo: number;
}

/** Sens anglais d'origine, par niveau, pour rédiger le français. */
export type Todo = Record<number, { kanji: Record<string, string[]>; words: Record<string, string> }>;

export function toKatakana(s: string): string {
  return s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

export function assemble(input: AssembleInput): { levels: LevelContent[]; report: Report; todo: Todo } {
  const hasStrokes = input.hasStrokes ?? (() => true);
  // Du plus facile (5) au plus difficile (1) : un mot prend le niveau de la première liste où il apparaît.
  const levels = [...input.levels].sort((a, b) => b - a);
  const frOf = (l: number): FrFile => input.fr[l] ?? { kanji: {}, words: {} };
  const report: Report = { missingFr: [], missingStrokes: [], blockedWords: [], kanaOnly: 0, solo: 0 };
  const todo: Todo = {};
  const content = new Map<number, LevelContent>();
  for (const l of levels) {
    content.set(l, { level: l, kanji: [], words: [] });
    todo[l] = { kanji: {}, words: {} };
  }

  // Kanji : par niveau, puis par point de code, pour un ordre stable.
  const raw = input.kanjiData as Record<string, RawKanji>;
  const kanjiById = new Map<string, KanjiEntry>();
  for (const l of levels) {
    const chars = Object.keys(raw)
      .filter((c) => raw[c].jlpt_new === l)
      .sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!);
    for (const c of chars) {
      const k = raw[c];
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
    for (const row of parseDeckCsv(deck, l)) {
      const id = `${row.written}|${row.kana}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const kanji = kanjiOf(row.written);
      if (kanji.length === 0) {
        report.kanaOnly++;
        continue;
      }
      if (!kanji.every((c) => kanjiById.has(c))) {
        report.blockedWords.push(id);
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

  return { levels: levels.map((l) => content.get(l)!), report, todo };
}
