import type { StrokeData } from './types';

type Pt = [number, number];

/** Épaisseur du trait « stylo », dans le repère des tracés (1024 unités de côté). */
export const PEN_WIDTH = 44;
/** Au-delà de cet angle entre deux segments, le coin reste net (crochet, angle d'un cadre) au lieu d'être arrondi. */
const SHARP_TURN_DEG = 50;
/** Crochets du pinceau à retirer : segment court et tournant, au début (attaque) ou à la fin (appui). Les vrais crochets de fin sont plus longs. */
const ENTRY_TICK = 100;
const EXIT_TICK = 50;
const TICK_TURN_DEG = 40;
const SUBDIVISIONS = 6;
const CAP_SIDES = 12;

const sub = (a: Pt, b: Pt): Pt => [b[0] - a[0], b[1] - a[1]];
const len = (v: Pt) => Math.hypot(v[0], v[1]);

function turnDeg(a: Pt, b: Pt, c: Pt): number {
  const u = sub(a, b);
  const v = sub(b, c);
  const d = len(u) * len(v);
  if (d === 0) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / d))) * 180) / Math.PI;
}

/** Courbe de Catmull-Rom passant par tous les points d'un tronçon sans coin net. */
function smoothRun(run: Pt[]): Pt[] {
  if (run.length < 3) return run;
  const out: Pt[] = [run[0]];
  for (let i = 0; i < run.length - 1; i++) {
    const p0 = run[Math.max(0, i - 1)];
    const p1 = run[i];
    const p2 = run[i + 1];
    const p3 = run[Math.min(run.length - 1, i + 2)];
    for (let s = 1; s <= SUBDIVISIONS; s++) {
      const t = s / SUBDIVISIONS;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

/** Ligne médiane adoucie : les courbes sont lissées, les coins nets sont gardés. */
export function smoothMedian(median: number[][]): Pt[] {
  const pts = median.map((p) => [p[0], p[1]] as Pt).filter((p, i, all) => i === 0 || len(sub(all[i - 1], p)) > 0);
  // Les lignes médianes suivent le pinceau : petit crochet d'attaque au début, d'appui à la fin. Un stylo n'en fait pas.
  while (pts.length > 2 && len(sub(pts[0], pts[1])) < ENTRY_TICK && turnDeg(pts[0], pts[1], pts[2]) > TICK_TURN_DEG) pts.shift();
  while (
    pts.length > 2 &&
    len(sub(pts[pts.length - 2], pts[pts.length - 1])) < EXIT_TICK &&
    turnDeg(pts[pts.length - 3], pts[pts.length - 2], pts[pts.length - 1]) > TICK_TURN_DEG
  ) {
    pts.pop();
  }
  if (pts.length < 3) return pts;
  const out: Pt[] = [];
  let run: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    const corner = i < pts.length - 1 && turnDeg(pts[i - 1], pts[i], pts[i + 1]) > SHARP_TURN_DEG;
    if (corner || i === pts.length - 1) {
      const s = smoothRun(run);
      out.push(...(out.length ? s.slice(1) : s));
      run = [pts[i]];
    }
  }
  return out;
}

const n = (x: number) => String(Math.round(x));
const polygon = (pts: Pt[]) => `M${pts.map((p) => `${n(p[0])},${n(p[1])}`).join('L')}Z`;

/**
 * Contour d'un trait d'épaisseur constante le long d'une ligne : un disque à chaque point et un rectangle par
 * segment, tous tournés dans le même sens (leur réunion est remplie). Seulement M, L et Z : lisible partout.
 */
export function penPath(line: Pt[], width = PEN_WIDTH): string {
  const r = width / 2;
  const parts: string[] = [];
  const disc = (c: Pt) =>
    polygon(Array.from({ length: CAP_SIDES }, (_, i) => {
      const a = (2 * Math.PI * i) / CAP_SIDES;
      return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Pt;
    }));
  line.forEach((p, i) => {
    parts.push(disc(p));
    if (i === 0) return;
    const a = line[i - 1];
    const d = sub(a, p);
    const l = len(d);
    if (l === 0) return;
    const nx = (-d[1] / l) * r;
    const ny = (d[0] / l) * r;
    // Même sens de rotation que les disques (angles croissants).
    parts.push(polygon([[a[0] - nx, a[1] - ny], [p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny], [a[0] + nx, a[1] + ny]]));
  });
  return parts.join('');
}

/** Mêmes traits, même ordre, mêmes lignes médianes (donc même correction), dessinés comme au stylo. */
export function penStrokes(data: StrokeData, width = PEN_WIDTH): StrokeData {
  return { strokes: data.medians.map((m) => penPath(smoothMedian(m), width)), medians: data.medians };
}
