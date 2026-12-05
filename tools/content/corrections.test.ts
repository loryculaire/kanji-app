import { describe, expect, it } from 'vitest';
import type { FrFile } from '../../src/domain/types';
import { assemble } from './assemble';
import { parseCorrections, unmatchedCorrections, type WordCorrection } from './corrections';

const header = 'expression,reading,meaning,tags,guid\n';
const kanjiData = {
  下: { jlpt_new: 5, meanings: ['Below'] },
  答: { jlpt_new: 4, meanings: ['Answer'] },
  楽: { jlpt_new: 4, meanings: ['Music'] },
};
const empty: FrFile = { kanji: {}, words: {} };
const corrections: WordCorrection[] = [
  { from: '下る|さがる', to: '下がる|さがる', note: 'okurigana' },
  { from: '答|こたえ', to: '答え|こたえ' },
];
const run = (decks: Record<number, string>, c = corrections) =>
  assemble({ kanjiData, decks, levels: [5, 4], fr: { 5: empty, 4: empty }, corrections: c });
const wordIds = (r: ReturnType<typeof run>) => r.levels.flatMap((l) => l.words.map((w) => `${l.level} ${w.id}`));

describe('corrections de source', () => {
  it('réécrit forme et lecture et recalcule les kanji', () => {
    const r = run({ 5: header, 4: header + '下る,さがる,to drop,t,a\n' });
    expect(wordIds(r)).toEqual(['4 下がる|さがる']);
    expect(r.levels[1].words[0].kanji).toEqual(['下']);
    expect(Object.keys(r.todo[4].words)).toEqual(['下がる|さがる']);
    expect(r.report.corrected).toBe(1);
  });

  it("un mot d'un seul kanji corrigé devient un mot ordinaire", () => {
    const r = run({ 5: header, 4: header + '答,こたえ,answer,t,a\n' });
    expect(r.levels[1].kanji.find((k) => k.id === '答')!.solo).toEqual([]);
    expect(wordIds(r)).toEqual(['4 答え|こたえ']);
    expect(r.report.solo).toBe(0);
  });

  it('fusionne avec la cible déjà présente au même niveau', () => {
    const r = run({ 5: header, 4: header + '答え,こたえ,answer,t,a\n答,こたえ,answer,t,b\n' });
    expect(wordIds(r)).toEqual(['4 答え|こたえ']);
  });

  it('fusionne avec la cible déjà présente à un niveau plus facile', () => {
    const r = run({ 5: header + '下がる,さがる,to hang down,t,a\n', 4: header + '下る,さがる,to drop,t,b\n' });
    expect(wordIds(r)).toEqual(['5 下がる|さがる']);
    expect(r.todo[5].words['下がる|さがる']).toBe('to hang down');
  });

  it('sans correction, la source est reprise telle quelle', () => {
    const r = run({ 5: header, 4: header + '下る,さがる,to drop,t,a\n' }, []);
    expect(wordIds(r)).toEqual(['4 下る|さがる']);
    expect(r.report.corrected).toBe(0);
  });
});

describe('unmatchedCorrections', () => {
  it('liste les corrections absentes de toutes les sources', () => {
    const decks = [header + '下る,さがる,to drop,t,a\n', header + '答え,こたえ,answer,t,b\n'];
    expect(unmatchedCorrections(decks, corrections)).toEqual(['答|こたえ']);
  });
  it('compare la lecture retenue (première forme)', () => {
    const decks = [header + 'お金持ち,かねもち; おかねもち,rich person,t,a\n'];
    expect(unmatchedCorrections(decks, [{ from: 'お金持ち|かねもち', to: 'お金持ち|おかねもち' }])).toEqual([]);
  });
});

describe('parseCorrections', () => {
  it('accepte un tableau valide', () => {
    expect(parseCorrections([{ from: 'a|b', to: 'c|d', note: 'n' }])).toEqual([{ from: 'a|b', to: 'c|d', note: 'n' }]);
  });
  it('refuse ce qui est mal formé', () => {
    expect(() => parseCorrections({})).toThrow(/tableau/);
    expect(() => parseCorrections([{ from: 'ab', to: 'c|d' }])).toThrow(/forme\|lecture/);
    expect(() => parseCorrections([{ from: 'a|b', to: 'c|' }])).toThrow(/forme\|lecture/);
    expect(() => parseCorrections([{ from: 'a|b', to: 'c|d' }, { from: 'a|b', to: 'e|f' }])).toThrow(/deux fois/);
  });
});
