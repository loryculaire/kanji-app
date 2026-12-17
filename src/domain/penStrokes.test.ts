import { describe, expect, it } from 'vitest';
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
    expect(line[0]).toEqual([130, 500]);
    expect(line[line.length - 1]).toEqual([800, 500]);
    const hook = smoothMedian([[500, 900], [500, 200], [420, 260]]);
    expect(hook[hook.length - 1]).toEqual([420, 260]);
  });

  it('une ligne médiane d’un seul point donne un point d’encre', () => {
    expect(subpaths(penPath(smoothMedian([[500, 500]])))).toHaveLength(1);
  });
});
