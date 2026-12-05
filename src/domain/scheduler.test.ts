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

  it('accepte une carte relue après sérialisation JSON (neuve, en apprentissage, acquise)', () => {
    const fresh = emptyCard(now);
    const c1 = answer(fresh, 'good', now);
    const c2 = answer(c1, 'good', c1.due);
    for (const [c, at] of [[fresh, now], [c1, c1.due], [c2, c2.due]] as const) {
      const revived = JSON.parse(JSON.stringify(c));
      expect(answer(revived, 'good', at)).toEqual(answer(c, 'good', at));
      expect(intervalLabels(revived, at)).toEqual(intervalLabels(c, at));
    }
  });

  it('répond comme si la révision avait lieu à now quand l’horloge a reculé', () => {
    const base = answer(emptyCard(now), 'again', now); // en apprentissage, palier 1
    const card = { ...base, last_review: new Date(+now + 3 * DAY) };
    expect(intervalLabels(card, now).again).toBe('1 min');
    const due = answer(card, 'good', now).due;
    expect(+due).toBeGreaterThanOrEqual(+now);
    expect(+due - +now).toBeLessThan(DAY);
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

  it('passe à l’unité supérieure aux frontières après arrondi', () => {
    expect(formatDelay(59.6 * 60_000)).toBe('1 h');
    expect(formatDelay(23.6 * 3_600_000)).toBe('1 j');
    expect(formatDelay(29.6 * DAY)).toBe('1 mois');
    expect(formatDelay(364.6 * DAY)).toBe('1 an');
  });

  it('traite les entrées non finies comme 1 min', () => {
    expect(formatDelay(NaN)).toBe('1 min');
    expect(formatDelay(Infinity)).toBe('1 min');
  });
});
