import { describe, expect, it } from 'vitest';
import { buildFreeQueue } from './freeReview';
import { applyFreeAnswer } from './queue';
import { scopeCards } from './eligibility';
import { answered, DAY, manyKanji, mapOf, NOW, smallContent } from './queue.fixtures';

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
    expect(buildFreeQueue(scope, states, smallContent(), () => 0)).toEqual([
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
    expect(buildFreeQueue([...scope, '映#lecture'], states, smallContent(), () => 0)).toEqual(['映#ecriture', '映#kanji-kana', '映#lecture']);
  });

  it('ignore toujours les cartes dont l’élément n’existe pas', () => {
    const content = smallContent();
    expect(buildFreeQueue(['幽#lecture', '映#lecture'], new Map(), content)).toEqual(['映#lecture']);
  });

  it('par défaut, l’ordre des cartes jamais introduites change d’un passage à l’autre', () => {
    const { ids, content } = manyKanji(20);
    const scope = ids.map((id) => `${id}#ecriture`);
    const orders = new Set<string>();
    for (let t = 0; t < 10; t++) {
      const q = buildFreeQueue(scope, new Map(), content);
      expect([...q].sort()).toEqual([...scope].sort());
      orders.add(q.join(' '));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('le hasard ne fait jamais passer une carte connue avant une carte jamais introduite, ni une carte trois fois plus stable avant une autre', () => {
    const scope = ['画#lecture', '映#lecture', '日#ecriture', '本#lecture', '日#lecture'];
    const states = mapOf([stronger, strong, mid, weak]);
    const stability = (c: string) => states.get(c)!.fsrs.stability;
    for (let t = 0; t < 50; t++) {
      const q = buildFreeQueue(scope, states, smallContent());
      expect(q[0]).toBe('日#ecriture');
      const known = q.slice(1);
      for (let a = 0; a < known.length; a++)
        for (let b = a + 1; b < known.length; b++) expect(stability(known[a])).toBeLessThan(stability(known[b]) * 3 + 1e-9);
    }
  });

  it('jamais introduites : le hasard ne fait pas passer un mot avant un kanji', () => {
    const scope = ['映画|えいが#lecture', '日本|にほん#lecture', '映#lecture', '画#lecture', '日#lecture', '本#lecture'];
    for (let t = 0; t < 30; t++) {
      const q = buildFreeQueue(scope, new Map(), smallContent());
      expect(q.slice(0, 4).every((c) => !c.includes('|'))).toBe(true);
      expect(q.slice(4).every((c) => c.includes('|'))).toBe(true);
    }
  });
});
