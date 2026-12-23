import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { StrokeData } from './types';
import { FELT_MAX_WIDTH, FELT_MIN_WIDTH, feltStrokes, feltWidth } from './feltStrokes';
import { PEN_WIDTH, penStrokes } from './penStrokes';

const horizontal = (y: number, from = 200, to = 800) => [[from, y], [to, y]];

describe('tracés « feutre »', () => {
  it('garde les lignes médianes (la correction ne change pas) et dessine chaque trait à l’épaisseur choisie', () => {
    const data = { strokes: ['M0,0Z', 'M1,1Z'], medians: [horizontal(700), horizontal(200)] };
    const felt = feltStrokes(data);
    expect(felt.medians).toBe(data.medians);
    expect(felt.strokes).toEqual(penStrokes(data, FELT_MAX_WIDTH).strokes);
  });

  it('les bouts sont vraiment ronds : l’écart au cercle reste sous une unité', () => {
    const cap = feltStrokes({ strokes: ['M0,0Z'], medians: [[[500, 500]]] }).strokes[0];
    const pts = [...cap.matchAll(/(\d+),(\d+)/g)].map((m) => [Number(m[1]) - 500, Number(m[2]) - 500]);
    const middles = pts.map((p, i) => Math.hypot(p[0] + pts[(i + 1) % pts.length][0], p[1] + pts[(i + 1) % pts.length][1]) / 2);
    expect(Math.min(...middles)).toBeGreaterThan(FELT_MAX_WIDTH / 2 - 1);
  });

  it('des traits bien espacés, seuls ou qui se croisent ont l’épaisseur maximale', () => {
    expect(feltWidth([horizontal(500)])).toBe(FELT_MAX_WIDTH);
    expect(feltWidth([horizontal(700), horizontal(300)])).toBe(FELT_MAX_WIDTH);
    expect(feltWidth([horizontal(500), [[500, 800], [500, 200]]])).toBe(FELT_MAX_WIDTH);
  });

  it('des traits parallèles rapprochés affinent le trait pour garder du blanc entre eux', () => {
    const width = feltWidth([horizontal(500), horizontal(410)]);
    expect(width).toBeLessThan(FELT_MAX_WIDTH);
    expect(90 - width).toBeGreaterThanOrEqual(30);
    expect(feltWidth([horizontal(500), horizontal(460)])).toBe(FELT_MIN_WIDTH);
  });

  it('deux traits alignés bout à bout ne comptent pas comme parallèles rapprochés', () => {
    expect(feltWidth([horizontal(500, 100, 450), horizontal(490, 460, 900)])).toBe(FELT_MAX_WIDTH);
  });
});

describe('tracés « feutre » sur les vrais kanji', () => {
  const all: Record<string, StrokeData> = {};
  for (const level of [1, 2, 3, 4, 5]) {
    Object.assign(all, JSON.parse(readFileSync(new URL(`../content/data/strokes-${level}.json`, import.meta.url), 'utf8')));
  }

  it('épais sur les kanji simples, plus fin sur les kanji chargés', () => {
    for (const char of '一口日川生') expect(feltWidth(all[char].medians), char).toBe(FELT_MAX_WIDTH);
    for (const char of '鷹議驚') expect(feltWidth(all[char].medians), char).toBe(FELT_MIN_WIDTH);
    const book = feltWidth(all['書'].medians);
    expect(book).toBeGreaterThan(FELT_MIN_WIDTH);
    expect(book).toBeLessThan(FELT_MAX_WIDTH);
  });

  it('un kanji de beaucoup de traits est affiné même sans parallèles serrées : 曜', () => {
    expect(feltWidth(all['曜'].medians)).toBeLessThanOrEqual(58);
  });

  it('sur tous les kanji : toujours plus épais que le stylo, dans les limites', () => {
    expect(FELT_MIN_WIDTH).toBeGreaterThan(PEN_WIDTH);
    const wrong = Object.entries(all).filter(([, d]) => {
      const w = feltWidth(d.medians);
      return !(w >= FELT_MIN_WIDTH && w <= FELT_MAX_WIDTH);
    });
    expect(wrong.map(([char]) => char)).toEqual([]);
  });
});
