import { describe, expect, it } from 'vitest';
import { exposureOf, kanjiStatus } from './progress';
import { applyAnswer, applyFreeAnswer, type CardState } from './queue';
import { isLearning } from './scheduler';
import { answered, DAY, mapOf, NOW } from './queueFixtures';

const past = new Date(+NOW - 200 * DAY);
/** easy puis good : intervalle de 39 j. */
const mature = (cardId: string) => answered(cardId, past, ['easy', 'good']);
/** easy : intervalle de 8 j. */
const young = (cardId: string) => answered(cardId, past, ['easy']);

describe('kanjiStatus', () => {
  it('aucune exposition → jamais-vu', () => {
    expect(kanjiStatus('映', new Map())).toBe('jamais-vu');
    // les cartes de mots ne comptent pas pour le kanji
    expect(kanjiStatus('映', mapOf([mature('映画|えいが#lecture')]))).toBe('jamais-vu');
  });

  it('vu seulement en révision libre → en-apprentissage', () => {
    expect(kanjiStatus('映', mapOf([applyFreeAnswer(undefined, '映#ecriture', NOW)]))).toBe('en-apprentissage');
  });

  it('toutes les cartes introduites à 21 j ou plus → acquis', () => {
    const states = mapOf([mature('映#lecture'), mature('映#ecriture')]);
    for (const s of states.values()) expect(s.fsrs.scheduled_days).toBeGreaterThanOrEqual(21);
    expect(kanjiStatus('映', states)).toBe('acquis');
    // une carte non introduite (même vue en révision libre) ne retient pas l'état
    states.set('映#kanji-kana', applyFreeAnswer(undefined, '映#kanji-kana', NOW));
    expect(kanjiStatus('映', states)).toBe('acquis');
    // après relecture JSON
    const revived = new Map<string, CardState>(JSON.parse(JSON.stringify([...states])));
    expect(kanjiStatus('映', revived)).toBe('acquis');
  });

  it('une seule carte sous 21 j → en-apprentissage', () => {
    const y = young('映#ecriture');
    expect(y.fsrs.scheduled_days).toBeLessThan(21);
    expect(isLearning(y.fsrs)).toBe(false);
    expect(kanjiStatus('映', mapOf([mature('映#lecture'), y]))).toBe('en-apprentissage');
  });

  it('carte mûre ratée, en réapprentissage → en-apprentissage', () => {
    const m = mature('映#lecture');
    const lapsed = applyAnswer(m, '映#lecture', 'again', new Date(m.fsrs.due));
    expect(isLearning(lapsed.fsrs)).toBe(true);
    expect(kanjiStatus('映', mapOf([lapsed]))).toBe('en-apprentissage');
  });
});

describe('exposureOf', () => {
  it('additionne les expositions des cartes de l’élément seulement', () => {
    const states = mapOf([
      answered('映#lecture', past, ['good', 'good']), // 2
      applyFreeAnswer(applyFreeAnswer(undefined, '映#ecriture', NOW), '映#ecriture', NOW), // 2
      answered('映画|えいが#lecture', past, ['good']), // 1, autre élément
    ]);
    expect(exposureOf('映', states)).toBe(4);
    expect(exposureOf('映画|えいが', states)).toBe(1);
    expect(exposureOf('画', states)).toBe(0);
  });
});
