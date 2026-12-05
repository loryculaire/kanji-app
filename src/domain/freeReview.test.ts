import { describe, expect, it } from 'vitest';
import { buildFreeQueue } from './freeReview';
import { applyFreeAnswer } from './queue';
import { scopeCards } from './eligibility';
import { answered, DAY, mapOf, NOW, smallContent } from './queue.fixtures';

describe('buildFreeQueue', () => {
  const past = new Date(+NOW - 60 * DAY);
  // stabilités croissantes : again < good,good < easy < easy,good
  const weak = answered('日#lecture', past, ['again']);
  const mid = answered('本#lecture', past, ['good', 'good']);
  const strong = answered('映#lecture', past, ['easy']);
  const stronger = answered('画#lecture', past, ['easy', 'good']);

  it('jamais introduites d’abord (dans l’ordre du périmètre), puis stabilité croissante', () => {
    expect(weak.fsrs.stability).toBeLessThan(mid.fsrs.stability);
    expect(mid.fsrs.stability).toBeLessThan(strong.fsrs.stability);
    expect(strong.fsrs.stability).toBeLessThan(stronger.fsrs.stability);
    const scope = ['画#lecture', '映#lecture', '日#ecriture', '本#lecture', '日#lecture', '映画|えいが#lecture'];
    // 日#ecriture vue en révision libre : toujours jamais introduite
    const states = mapOf([stronger, strong, mid, weak, applyFreeAnswer(undefined, '日#ecriture', past)]);
    expect(buildFreeQueue(scope, states, smallContent())).toEqual([
      '日#ecriture',
      '映画|えいが#lecture',
      '日#lecture',
      '本#lecture',
      '映#lecture',
      '画#lecture',
    ]);
  });

  it('couvre tout le périmètre, ignore les états hors périmètre, sans doublon', () => {
    const scope = scopeCards(new Set(['映']), smallContent(), 'all');
    const states = mapOf([strong, weak]);
    expect(buildFreeQueue([...scope, '映#lecture'], states, smallContent())).toEqual(['映#ecriture', '映#kanji-kana', '映#lecture']);
  });

  it('ignore toujours les cartes dont l’élément n’existe pas', () => {
    const content = smallContent();
    expect(buildFreeQueue(['幽#lecture', '映#lecture'], new Map(), content)).toEqual(['映#lecture']);
  });
});
