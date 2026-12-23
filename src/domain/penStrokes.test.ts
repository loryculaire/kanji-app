import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { StrokeData } from './types';
import { PEN_WIDTH, penPath, penStrokes, smoothMedian } from './penStrokes';

/** Aire signée d'un sous-chemin « Mx,yLx,y…Z ». */
function signedArea(sub: string): number {
  const pts = sub.replace(/^M|Z$/g, '').split('L').map((p) => p.split(',').map(Number));
  return pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;
}
const subpaths = (d: string) => d.match(/M[^Z]*Z/g) ?? [];

describe('tracés « stylo »', () => {
  it('garde le nombre de traits, leur ordre et les lignes médianes (la correction ne change pas)', () => {
    const data = { strokes: ['M0,0Z', 'M1,1Z'], medians: [[[100, 500], [900, 500]], [[500, 800], [480, 400], [500, 0]]] };
    const pen = penStrokes(data);
    expect(pen.medians).toBe(data.medians);
    expect(pen.strokes).toHaveLength(2);
    expect(pen.strokes[0]).not.toBe(data.strokes[0]);
  });

  it('un trait droit couvre la ligne avec l’épaisseur voulue', () => {
    const d = penPath([[100, 500], [900, 500]]);
    const xs = [...d.matchAll(/(-?\d+),(-?\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(Math.min(...xs.map((p) => p[1]))).toBe(500 - PEN_WIDTH / 2);
    expect(Math.max(...xs.map((p) => p[1]))).toBe(500 + PEN_WIDTH / 2);
    expect(Math.min(...xs.map((p) => p[0]))).toBe(100 - PEN_WIDTH / 2);
    expect(Math.max(...xs.map((p) => p[0]))).toBe(900 + PEN_WIDTH / 2);
  });

  it('tous les morceaux tournent dans le même sens : leur réunion est remplie, sans trou', () => {
    const d = penPath(smoothMedian([[200, 700], [600, 720], [620, 300], [500, 250]]));
    const signs = new Set(subpaths(d).map((s) => Math.sign(signedArea(s))));
    expect(signs.size).toBe(1);
    expect(d).toMatch(/^[MLZ0-9,-]+$/);
  });

  it('lisse les courbes mais garde les coins nets et les extrémités', () => {
    const corner = smoothMedian([[100, 800], [800, 800], [800, 100]]);
    expect(corner).toContainEqual([800, 800]);
    expect(corner[0]).toEqual([100, 800]);
    expect(corner[corner.length - 1]).toEqual([800, 100]);
    const curve = smoothMedian([[100, 800], [400, 760], [700, 650], [900, 450]]);
    expect(curve.length).toBeGreaterThan(4);
    for (const p of [[400, 760], [700, 650]]) expect(curve.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6)).toBe(true);
  });

  it('retire le petit crochet d’attaque du pinceau et l’appui final, mais garde un vrai crochet de fin', () => {
    const line = smoothMedian([[100, 540], [130, 500], [800, 500], [815, 470]]);
    // Droit d'un bout à l'autre, sans perdre l'étendue du trait.
    expect(line).toEqual([[100, 500], [815, 500]]);
    const hook = smoothMedian([[500, 900], [500, 200], [420, 260]]);
    expect(hook[hook.length - 1]).toEqual([420, 260]);
  });

  it('une ligne médiane d’un seul point donne un point d’encre', () => {
    expect(subpaths(penPath(smoothMedian([[500, 500]])))).toHaveLength(1);
  });
});

describe('tracés « stylo » sur les vrais kanji', () => {
  const all: Record<string, StrokeData> = {};
  for (const level of [1, 2, 3, 4, 5]) {
    Object.assign(all, JSON.parse(readFileSync(new URL(`../content/data/strokes-${level}.json`, import.meta.url), 'utf8')));
  }
  const line = (char: string, stroke: number) => smoothMedian(all[char].medians[stroke - 1]);
  const turn = (a: number[], b: number[], c: number[]) => {
    const d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return (Math.atan2(Math.sin(d), Math.cos(d)) * 180) / Math.PI;
  };
  const turns = (l: number[][]) => l.slice(1, -1).map((p, i) => turn(l[i], p, l[i + 2]));
  const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  it('les traits horizontaux partent et finissent droit, sans décrochement', () => {
    expect(line('一', 1)).toHaveLength(2);
    expect(line('七', 1)).toHaveLength(2);
    expect(line('語', 2)).toHaveLength(2);
    // Attaque en deux temps au début d'un trait vertical.
    expect(line('計', 9)).toHaveLength(2);
    // Pied du côté droit de 白.
    for (const [char, stroke] of [['白', 3], ['田', 2]] as const) {
      expect(Math.max(...turns(line(char, stroke)).slice(1).map(Math.abs)), char).toBeLessThan(15);
    }
  });

  it('les coins de cadre sont un seul angle net, pas un biseau', () => {
    for (const [char, stroke] of [['語', 6], ['語', 13], ['口', 2], ['九', 2]] as const) {
      const sharp = turns(line(char, stroke)).filter((t) => t < -30);
      expect(sharp, `${char} trait ${stroke}`).toHaveLength(1);
    }
  });

  it('garde les vraies formes : bas arrondi de 七, coin de 亡, haut de 月, crochets', () => {
    expect(Math.max(...turns(line('七', 2)).slice(0, -1))).toBeLessThan(50);
    expect(Math.max(...turns(line('七', 2)))).toBeGreaterThan(70);
    expect(Math.max(...turns(line('盲', 3)))).toBeGreaterThan(50);
    expect(line('慶', 10)[0]).toEqual(all['慶'].medians[9][0]);
    expect(line('脳', 2)[0]).toEqual(all['脳'].medians[1][0]);
    expect(line('子', 2).at(-1)).toEqual(all['子'].medians[1].at(-1));
  });

  it('sur tous les kanji : aucun biseau, et chaque trait garde son sens et sa place', () => {
    const wrong: string[] = [];
    for (const [char, data] of Object.entries(all)) {
      data.medians.forEach((median, i) => {
        const l = smoothMedian(median);
        const t = turns(l);
        const bevel = t.some((a, k) => k > 0 && a * t[k - 1] > 0 && Math.min(Math.abs(a), Math.abs(t[k - 1])) > 30 && Math.abs(a + t[k - 1]) > 90 && gap(l[k], l[k + 1]) < 90);
        const start = median[0];
        const end = median[median.length - 1];
        const finite = l.every((p) => p.every(Number.isFinite));
        if (bevel || !finite || gap(l[0], start) > 100 || gap(l[l.length - 1], end) > 100) wrong.push(`${char} ${i + 1}`);
      });
    }
    expect(Object.keys(all)).toHaveLength(2278);
    expect(wrong).toEqual([]);
  });
});
