import { describe, expect, it } from 'vitest';
import { fontStrokes, type GlyphRaster } from './fontStrokes';

const N = 256;
type Box = [x0: number, y0: number, x1: number, y1: number];

/** Glyphe fait de rectangles pleins, en cases (y vers le bas). */
function glyph(...boxes: Box[]): GlyphRaster {
  const ink = new Uint8Array(N * N);
  for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < y1; y++) ink.fill(255, y * N + x0, y * N + x1);
  return { size: N, ink };
}
/** Boîte d'un tracé, ramenée en cases. */
function boxOf(path: string): Box {
  const pts = [...path.matchAll(/(-?\d+),(-?\d+)/g)].map((m) => [Number(m[1]) / 4, (900 - Number(m[2])) / 4]);
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function expectBox(path: string, box: Box) {
  boxOf(path).forEach((v, i) => expect(Math.abs(v - box[i])).toBeLessThanOrEqual(1.5));
}

// 十 au pinceau : horizontale qui monte, verticale un peu décalée.
const JUU = [
  [[150, 360], [500, 385], [880, 420]],
  [[500, 800], [495, 400], [490, -60]],
];

describe('fontStrokes', () => {
  it('rend chaque trait du glyphe entier, croisement compris, dans l’ordre d’écriture', () => {
    const r = fontStrokes(glyph([30, 120, 226, 136], [120, 24, 136, 240]), JUU)!;
    expect(r.strokes!).toHaveLength(2);
    expectBox(r.strokes![0], [30, 120, 226, 136]);
    expectBox(r.strokes![1], [120, 24, 136, 240]);
  });

  it('rend le milieu de chaque trait, dans son sens d’écriture, et l’épaisseur de la police', () => {
    const r = fontStrokes(glyph([30, 120, 226, 136], [120, 24, 136, 240]), JUU)!;
    const [barre, montant] = r.lines;
    for (const [, y] of barre) expect(Math.abs(y - (900 - 128 * 4))).toBeLessThanOrEqual(8);
    for (const [x] of montant) expect(Math.abs(x - 128 * 4)).toBeLessThanOrEqual(8);
    expect(barre[0][0]).toBeLessThan(barre[barre.length - 1][0]);
    expect(montant[0][1]).toBeGreaterThan(montant[montant.length - 1][1]);
    expect(Math.abs(r.width - 64)).toBeLessThanOrEqual(8);
  });

  it('ne produit que des tracés lisibles par hanzi-writer', () => {
    const r = fontStrokes(glyph([30, 120, 226, 136], [120, 24, 136, 240]), JUU)!;
    for (const s of r.strokes!) expect(s).toMatch(/^M[MLZ0-9,-]+Z$/);
  });

  it('refuse un glyphe qui n’a pas les mêmes traits', () => {
    // Trois barres horizontales pour un 十.
    const r = fontStrokes(glyph([30, 40, 226, 56], [30, 120, 226, 136], [30, 200, 226, 216]), JUU)!;
    expect(r.strokes).toBeNull();
  });

  it('rend null pour un glyphe vide', () => {
    expect(fontStrokes(glyph(), JUU)).toBeNull();
  });
});
