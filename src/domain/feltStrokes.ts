import { penStrokes, smoothMedian } from './penStrokes';
import type { StrokeData } from './types';

type Pt = [number, number];

/** Épaisseurs du trait « feutre », dans le repère des tracés (1024 unités de côté) : kanji aéré, kanji très chargé. */
export const FELT_MAX_WIDTH = 72;
export const FELT_MIN_WIDTH = 52;
/** Blanc à garder entre deux traits parallèles voisins : en dessous, 書 ou 驚 deviennent une tache. */
const MIN_WHITE = 32;
/** Au-delà de ce nombre de traits, chaque trait de plus affine le feutre : 曜 se bouche par ses petits traits obliques. */
const AIRY_STROKES = 10;
const WIDTH_PER_EXTRA_STROKE = 2;
/** Deux segments sont « parallèles » jusqu'à cet angle ; au-delà, ils se croisent ou se rejoignent, sans se boucher. */
const PARALLEL_COS = Math.cos((25 * Math.PI) / 180);
const SAMPLE_STEP = 16;
/** Deux traits ne sont voisins que s'ils se font face sur au moins cette longueur. */
const MIN_FACING = 48;

interface Sample {
  at: Pt;
  dir: Pt;
}

/** Points régulièrement espacés le long d'une ligne, avec la direction du trait. */
function sampleLine(line: Pt[]): Sample[] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i];
    const d: Pt = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(d[0], d[1]);
    const count = Math.max(1, Math.round(length / SAMPLE_STEP));
    return Array.from({ length: count }, (_, k): Sample => {
      const t = (k + 0.5) / count;
      return { at: [a[0] + d[0] * t, a[1] + d[1] * t], dir: [d[0] / length, d[1] / length] };
    });
  });
}

/** Distance, perpendiculairement au trait, jusqu'au segment à peu près parallèle le plus proche de `line`. */
function facingDistance({ at, dir }: Sample, line: Pt[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const v: Pt = [line[i][0] - a[0], line[i][1] - a[1]];
    const along = dir[0] * v[0] + dir[1] * v[1];
    if (Math.abs(along) < PARALLEL_COS * Math.hypot(v[0], v[1])) continue;
    const t = ((at[0] - a[0]) * dir[0] + (at[1] - a[1]) * dir[1]) / along;
    if (t < 0 || t > 1) continue;
    nearest = Math.min(nearest, Math.hypot(a[0] + v[0] * t - at[0], a[1] + v[1] * t - at[1]));
  }
  return nearest;
}

/** Plus petit écart entre deux traits parallèles du kanji (médiane sur la longueur où ils se font face). */
function tightestGap(lines: Pt[][]): number {
  let tightest = Infinity;
  for (const line of lines) {
    const samples = sampleLine(line);
    for (const other of lines) {
      if (other === line) continue;
      const facing = samples.map((s) => facingDistance(s, other)).filter(Number.isFinite);
      if (facing.length * SAMPLE_STEP < MIN_FACING) continue;
      facing.sort((a, b) => a - b);
      tightest = Math.min(tightest, facing[Math.floor(facing.length / 2)]);
    }
  }
  return tightest;
}

/** Épaisseur du feutre pour un kanji : la même pour tous ses traits, réduite quand ils sont nombreux ou très serrés. */
export function feltWidth(medians: StrokeData['medians']): number {
  const room = Math.floor(tightestGap(medians.map(smoothMedian)) - MIN_WHITE);
  const byCount = FELT_MAX_WIDTH - WIDTH_PER_EXTRA_STROKE * Math.max(0, medians.length - AIRY_STROKES);
  return Math.max(FELT_MIN_WIDTH, Math.min(FELT_MAX_WIDTH, byCount, room));
}

/** Mêmes traits, même ordre, mêmes lignes médianes (donc même correction), dessinés au feutre. */
export function feltStrokes(data: StrokeData): StrokeData {
  return penStrokes(data, feltWidth(data.medians));
}
