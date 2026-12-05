import { describe, expect, it } from 'vitest';
import { answer, emptyCard, formatDelay, intervalLabels, isLearning } from './scheduler';

const now = new Date(2026, 11, 5, 10, 0);
const DAY = 86_400_000;

describe('scheduler', () => {
  it('suit les paliers 1 min puis 10 min puis passe en jours', () => {
    const c0 = emptyCard(now);
    expect(+answer(c0, 'again', now).due - +now).toBe(60_000);
    const c1 = answer(c0, 'good', now);
    expect(+c1.due - +now).toBe(600_000);
    expect(isLearning(c1)).toBe(true);
    const c2 = answer(c1, 'good', c1.due);
    expect(isLearning(c2)).toBe(false);
    expect(+c2.due - +c1.due).toBeGreaterThanOrEqual(DAY);
    expect(isLearning(answer(c0, 'easy', now))).toBe(false);
  });

  it('renvoie en réapprentissage à 10 min une carte acquise ratée', () => {
    const c2 = answer(answer(emptyCard(now), 'good', now), 'good', new Date(+now + 600_000));
    const lapsed = answer(c2, 'again', c2.due);
    expect(isLearning(lapsed)).toBe(true);
    expect(+lapsed.due - +c2.due).toBe(600_000);
  });

  it('allonge strictement les intervalles après trois « Correct » à l’échéance', () => {
    let c = answer(answer(emptyCard(now), 'good', now), 'good', new Date(+now + 600_000));
    const ivls: number[] = [];
    for (let i = 0; i < 3; i++) {
      const prev = c.due;
      c = answer(c, 'good', c.due);
      ivls.push(+c.due - +prev);
    }
    expect(ivls[1]).toBeGreaterThan(ivls[0]);
    expect(ivls[2]).toBeGreaterThan(ivls[1]);
  });

  it('accepte une carte relue après sérialisation JSON', () => {
    const c1 = answer(emptyCard(now), 'good', now);
    const revived = JSON.parse(JSON.stringify(c1));
    const at = c1.due;
    expect(answer(revived, 'good', at)).toEqual(answer(c1, 'good', at));
    expect(intervalLabels(revived, at)).toEqual(intervalLabels(c1, at));
  });

  it('ne lève pas d’erreur et ne produit pas d’échéance passée si l’horloge recule', () => {
    const c1 = answer(emptyCard(now), 'good', now);
    const earlier = new Date(+now - 3 * DAY);
    for (const r of ['again', 'hard', 'good', 'easy'] as const) {
      expect(+answer(c1, r, earlier).due).toBeGreaterThanOrEqual(+earlier);
    }
    expect(() => intervalLabels(c1, earlier)).not.toThrow();
  });

  it('affiche les délais des quatre boutons', () => {
    const l = intervalLabels(emptyCard(now), now);
    expect(l.again).toBe('1 min');
    expect(l.good).toBe('10 min');
    expect(Object.keys(l)).toEqual(['again', 'hard', 'good', 'easy']);
  });
});

describe('formatDelay', () => {
  it('formate selon l’unité', () => {
    expect(formatDelay(60_000)).toBe('1 min');
    expect(formatDelay(600_000)).toBe('10 min');
    expect(formatDelay(30_000)).toBe('1 min');
    expect(formatDelay(-5_000)).toBe('1 min');
    expect(formatDelay(3 * 3_600_000)).toBe('3 h');
    expect(formatDelay(DAY)).toBe('1 j');
    expect(formatDelay(29 * DAY)).toBe('29 j');
    expect(formatDelay(60 * DAY)).toBe('2 mois');
    expect(formatDelay(365 * DAY)).toBe('1 an');
    expect(formatDelay(800 * DAY)).toBe('2 ans');
  });
});
