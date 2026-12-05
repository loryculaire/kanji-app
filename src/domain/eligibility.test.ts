import { describe, expect, it } from 'vitest';
import { buildIndex } from '../content/index';
import {
  eligibleWords,
  elementOf,
  exampleWords,
  needsMeaningHint,
  scopeCards,
  toutKanji,
} from './eligibility';
import type { KanjiEntry, WordEntry } from './types';

const k = (id: string): KanjiEntry => ({ id, level: 5, fr: [], on: [], kun: [], solo: [] });
const w = (written: string, kana: string, kanji: string[]): WordEntry => ({
  id: `${written}|${kana}`, written, kana, level: 5, fr: [], kanji,
});
const eiga = w('映画', 'えいが', ['映', '画']);
const taberu = w('食べる', 'たべる', ['食']);
const kouenParc = w('公園', 'こうえん', ['公', '園']);
const kouenConf = w('講演', 'こうえん', ['講', '演']);
const c = buildIndex(
  [{ level: 5, kanji: [k('映'), k('画'), k('食')], words: [eiga, taberu] }],
  [],
);
const ids = (ws: WordEntry[]) => ws.map((x) => x.id);

describe('eligibility', () => {
  it('requires all kanji of a word', () => {
    expect(ids(eligibleWords(new Set(['映']), c))).not.toContain('映画|えいが');
    expect(ids(eligibleWords(new Set(['映', '画']), c))).toContain('映画|えいが');
    expect(ids(eligibleWords(new Set(['食']), c))).toContain('食べる|たべる');
  });
  it('merges selections', () => {
    const tout = toutKanji([
      { id: 'a', name: 'A', kanji: ['映'] },
      { id: 'b', name: 'B', kanji: ['画'] },
    ]);
    expect(ids(eligibleWords(tout, c))).toContain('映画|えいが');
  });
  it('lists cards', () => {
    expect(scopeCards(new Set(['映']), c, 'all')).toEqual(['映#lecture', '映#ecriture', '映#kanji-kana']);
    expect(scopeCards(new Set(['映', '画']), c, 'kana-kanji')).toEqual(['映画|えいが#kana-kanji']);
    expect(scopeCards(new Set(['映', '画']), c, 'all')).toEqual([
      '映#lecture', '映#ecriture', '映#kanji-kana',
      '画#lecture', '画#ecriture', '画#kanji-kana',
      '映画|えいが#lecture', '映画|えいが#rappel', '映画|えいが#kanji-kana', '映画|えいが#kana-kanji',
    ]);
    expect(scopeCards(new Set(['映']), c, 'rappel')).toEqual([]);
    expect(scopeCards(new Set(['inconnu']), c, 'all')).toEqual([]);
  });
  it('splits card ids at the last #', () => {
    expect(elementOf('映画|えいが#kana-kanji')).toEqual({ elementId: '映画|えいが', exercise: 'kana-kanji' });
    expect(elementOf('映#ecriture')).toEqual({ elementId: '映', exercise: 'ecriture' });
  });
  it('detects homophones', () => {
    expect(needsMeaningHint(kouenParc, [kouenParc, kouenConf])).toBe(true);
    expect(needsMeaningHint(kouenParc, [kouenParc, eiga])).toBe(false);
  });
  it('gives at most 3 example words', () => {
    const pool = ['a', 'b', 'c', 'd'].map((x) => w(`映${x}`, x, ['映']));
    expect(ids(exampleWords('映', pool))).toEqual(['映a|a', '映b|b', '映c|c']);
    expect(exampleWords('画', pool)).toEqual([]);
  });
});
