/** Une partie de l'élément tel qu'écrit : un kanji à tracer, ou des kana donnés à leur place. */
export type TracePart = { kind: 'kanji'; char: string; step: number } | { kind: 'kana'; text: string };

export interface TracePlan {
  parts: TracePart[];
  /** Kanji à tracer, dans l'ordre d'écriture (un kanji répété se trace à chaque fois). */
  steps: string[];
  /** Kanji sans données de tracé ; non vide si rien n'est traçable. La carte se note alors de tête. */
  missing: string[];
}

/** Mot : seuls ses kanji se tracent ; les kana (okurigana, 々…) restent affichés à leur place. */
export function planWord(written: string, kanji: readonly string[], hasData: (c: string) => boolean): TracePlan {
  const parts: TracePart[] = [];
  const steps: string[] = [];
  for (const c of Array.from(written)) {
    if (kanji.includes(c)) {
      parts.push({ kind: 'kanji', char: c, step: steps.length });
      steps.push(c);
      continue;
    }
    const last = parts[parts.length - 1];
    if (last?.kind === 'kana') last.text += c;
    else parts.push({ kind: 'kana', text: c });
  }
  const missing = steps.length === 0 ? [written] : [...new Set(steps.filter((c) => !hasData(c)))];
  return { parts, steps, missing };
}

export function planKanji(char: string, hasData: (c: string) => boolean): TracePlan {
  return planWord(char, [char], hasData);
}
