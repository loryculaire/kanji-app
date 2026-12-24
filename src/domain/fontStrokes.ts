import { smoothMedian } from './penStrokes';
import type { StrokeData } from './types';

type Pt = [number, number];

/**
 * Glyphe d'une police, en niveaux de gris : `size` × `size` cases couvrant le repère des tracés
 * (1024 unités de côté, première ligne en haut). 0 = blanc, 255 = encre.
 */
export interface GlyphRaster {
  size: number;
  ink: Uint8Array | Uint8ClampedArray;
}

const EM = 1024;
/** Haut du repère des tracés (hanzi-writer) : l'axe y monte, de -124 à 900. */
const TOP = 900;
/** Écart entre deux points des lignes médianes, en cases : pendant le recalage, puis pour le découpage. */
const SAMPLE_STEP = 4;
const FINE_STEP = 1.5;
/** Un point sur trois suffit pour les lignes rendues. */
const CENTER_STEP = 3;
/** Prolongement maximal du bout d'un trait, en part de la zone. */
const MAX_EXTENSION = 0.25;
/** Le recalage ne regarde qu'un point du squelette sur deux : même résultat, deux fois plus vite. */
const BONE_STEP = 2;
/** Pente au-delà de laquelle un trait n'est plus « à peu près horizontal ». */
const FLAT_SLOPE = 0.4;
const ITERATIONS = 24;
/** Portée finale de l'attraction du glyphe, en part de la zone. */
const TIGHT = 0.012;
/** Réglages essayés l'un après l'autre jusqu'à un recalage sûr ; le premier suffit pour la plupart des kanji. */
interface Attempt {
  /** Portée de l'attraction au départ, en part de la zone. */
  wide: number;
  /** Part du recalage où le kanji bouge d'un seul tenant. */
  together: number;
}
const ATTEMPTS: Attempt[] = [
  { wide: 0.05, together: 0.6 },
  { wide: 0.03, together: 0.8 },
  { wide: 0.08, together: 0.6 },
  { wide: 0.03, together: 0.3 },
  { wide: 0.05, together: 0.95 },
];
/** Poids d'un écart de direction, et poids de « aucun trait » (empattement, crochet propre à la police). */
const TURN = 6;
const OUTLIER = 0.05;
/** Largeur du lissage des déplacements le long d'un trait, en cases : raide au début, plus souple à la fin. */
const STIFF = 40;
const SUPPLE = 7;
/** Part minimale des lignes médianes recalées qui doit tomber dans l'encre, pour le kanji et pour chaque trait. */
const MIN_COVER = 0.9;
const MIN_STROKE_COVER = 0.6;
/** Un trait recalé garde à peu près sa longueur et son inclinaison ; les plus courts (part de la zone) sont plus libres. */
const SHORT_STROKE = 0.2;
const MIN_LENGTH = 0.4;
const MAX_LENGTH = 4.5;
const MIN_TILT_COS = Math.cos((50 * Math.PI) / 180);
/** Encre prêtée au bord d'un trait voisin, sous la mi-hauteur : évite un filet blanc entre deux traits qui se touchent. */
const TOUCH = 0.4;
/** Part maximale d'encre loin de tout trait : au-delà, un trait du glyphe n'a pas trouvé sa ligne médiane. */
const MAX_STRAY = 0.02;
/**
 * Un crochet ou un empattement propre à la police (le bas de 未 en manuscrit) dépasse ce seuil sans que rien soit faux :
 * on l'accepte si toutes les tentatives tombent sur le même découpage.
 */
const MAX_AGREED_STRAY = 0.08;
const AGREEMENT = 0.016;

interface Sample {
  x: number;
  y: number;
  /** Direction du trait en ce point. */
  dx: number;
  dy: number;
  /** Demi-épaisseur de l'encre autour de ce point. */
  r: number;
}

/** Distance de chaque case d'encre au blanc le plus proche (chanfrein 3-4, en cases). */
function distanceToWhite(ink: Uint8Array, n: number): Float32Array {
  const d = new Float32Array(n * n);
  const D = Math.SQRT2;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : d[y * n + x]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (ink[y * n + x]) d[y * n + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D);
  for (let y = n - 1; y >= 0; y--)
    for (let x = n - 1; x >= 0; x--)
      if (ink[y * n + x])
        d[y * n + x] = Math.min(d[y * n + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D);
  return d;
}

/** Squelette de l'encre (amincissement de Zhang et Suen) : une ligne d'une case au milieu de chaque trait. */
function skeleton(ink: Uint8Array, n: number): Pt[] {
  const a = Uint8Array.from(ink);
  for (let i = 0; i < n; i++) a[i] = a[(n - 1) * n + i] = a[i * n] = a[i * n + n - 1] = 0;
  const around = [-n, -n + 1, 1, n + 1, n, n - 1, -1, -n - 1];
  let live: number[] = [];
  a.forEach((v, i) => v && live.push(i));
  for (let changed = true; changed; ) {
    changed = false;
    for (const step of [0, 1]) {
      const drop = live.filter((i) => {
        const p = around.map((o) => a[i + o]);
        const count = p.reduce((s, v) => s + v, 0);
        if (count < 2 || count > 6) return false;
        let turns = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turns++;
        if (turns !== 1) return false;
        return step === 0 ? !(p[0] && p[2] && p[4]) && !(p[2] && p[4] && p[6]) : !(p[0] && p[2] && p[6]) && !(p[0] && p[4] && p[6]);
      });
      for (const i of drop) a[i] = 0;
      if (drop.length) {
        changed = true;
        live = live.filter((i) => a[i]);
      }
    }
  }
  return live.map((i) => [i % n, Math.floor(i / n)]);
}

interface BoneDirection {
  dx: number;
  dy: number;
  sure: number;
}

/** Direction de la ligne en chaque point du squelette ; `sure` vaut 0 à un croisement, 1 sur une ligne droite. */
function directions(points: Pt[], n: number): BoneDirection[] {
  const has = new Uint8Array(n * n);
  for (const [x, y] of points) has[y * n + x] = 1;
  const R = 5;
  return points.map(([x, y]) => {
    let xx = 0;
    let xy = 0;
    let yy = 0;
    for (let v = Math.max(0, y - R); v <= Math.min(n - 1, y + R); v++)
      for (let u = Math.max(0, x - R); u <= Math.min(n - 1, x + R); u++)
        if (has[v * n + u]) {
          xx += (u - x) ** 2;
          xy += (u - x) * (v - y);
          yy += (v - y) ** 2;
        }
    const angle = Math.atan2(2 * xy, xx - yy) / 2;
    const total = xx + yy;
    return { dx: Math.cos(angle), dy: Math.sin(angle), sure: total ? Math.hypot(xx - yy, 2 * xy) / total : 0 };
  });
}

/** Points réguliers le long d'une ligne brisée, avec leur direction. */
function resample(line: Pt[], step: number): Sample[] {
  const out: Sample[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) continue;
    const count = Math.max(1, Math.round(length / step));
    for (let k = out.length ? 1 : 0; k <= count; k++) {
      const t = k / count;
      out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: 0, dy: 0, r: 0 });
    }
  }
  if (out.length === 0) out.push({ x: line[0][0], y: line[0][1], dx: 0, dy: 0, r: 0 });
  orient(out);
  return out;
}

function orient(line: Sample[]): void {
  line.forEach((s, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    s.dx = (b.x - a.x) / l;
    s.dy = (b.y - a.y) / l;
  });
}

/** Pente moyenne des parties à peu près horizontales. */
function flatSlope(parts: { dx: number; dy: number }[]): number {
  let run = 0;
  let rise = 0;
  for (const { dx, dy } of parts) {
    if (Math.abs(dy) > FLAT_SLOPE * Math.abs(dx)) continue;
    run += Math.abs(dx);
    rise += dy * Math.sign(dx);
  }
  return run ? rise / run : 0;
}

/** Au pinceau les traits horizontaux montent vers la droite, dans une police imprimée non : même pente que le glyphe. */
function level(lines: Sample[][], dirs: BoneDirection[]): void {
  const shear = flatSlope(dirs.filter((d) => d.sure > 0.8)) - flatSlope(lines.flat());
  for (const s of lines.flat()) s.y += shear * s.x;
  lines.forEach(orient);
}

/** Étire les lignes médianes pour qu'elles occupent la même boîte que le squelette du glyphe. */
function fitBox(lines: Sample[][], bones: Pt[]): void {
  const all = lines.flat();
  const range = (v: number[]) => v.reduce(([lo, hi], x) => [Math.min(lo, x), Math.max(hi, x)], [Infinity, -Infinity]);
  const [x0, x1] = range(all.map((s) => s.x));
  const [y0, y1] = range(all.map((s) => s.y));
  const [u0, u1] = range(bones.map((b) => b[0]));
  const [v0, v1] = range(bones.map((b) => b[1]));
  // Un trait seul (一) n'a pas de hauteur : on le déplace sans l'étirer.
  const scale = (from: number, to: number) => (from > 20 && to > 20 ? Math.min(1.6, Math.max(0.6, to / from)) : 1);
  const kx = scale(x1 - x0, u1 - u0);
  const ky = scale(y1 - y0, v1 - v0);
  for (const s of all) {
    s.x = (u0 + u1) / 2 + (s.x - (x0 + x1) / 2) * kx;
    s.y = (v0 + v1) / 2 + (s.y - (y0 + y1) / 2) * ky;
  }
  lines.forEach(orient);
}

/**
 * Rapproche les lignes médianes du squelette du glyphe (recalage souple, à la « Coherent Point Drift »). Chaque point du
 * squelette attire les lignes proches de même direction, en se partageant entre elles : deux traits voisins ne se rabattent
 * pas sur le même. Le kanji bouge d'abord d'un seul tenant, puis chaque trait finit de se placer seul.
 */
function register(lines: Sample[][], bones: Pt[], dirs: BoneDirection[], n: number, { wide, together: joint }: Attempt): void {
  const all = lines.flat();
  const count = all.length;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const pullX = new Float32Array(count);
  const pullY = new Float32Array(count);
  const weight = new Float32Array(count);
  const near = new Int32Array(count);
  const share = new Float32Array(count);
  for (let it = 0; it < ITERATIONS; it++) {
    const progress = it / (ITERATIONS - 1);
    const tau = n * wide * (TIGHT / wide) ** progress;
    const reach = 3 * tau;
    for (let j = 0; j < count; j++) {
      x[j] = all[j].x;
      y[j] = all[j].y;
    }
    pullX.fill(0);
    pullY.fill(0);
    weight.fill(0);
    for (let b = 0; b < bones.length; b += BONE_STEP) {
      const [bx, by] = bones[b];
      const { dx, dy, sure } = dirs[b];
      let found = 0;
      let total = OUTLIER;
      for (let j = 0; j < count; j++) {
        const ex = bx - x[j];
        if (ex > reach || ex < -reach) continue;
        const ey = by - y[j];
        if (ey > reach || ey < -reach) continue;
        const cross = dx * all[j].dy - dy * all[j].dx;
        const w = Math.exp(-(ex * ex + ey * ey) / (2 * tau * tau) - TURN * sure * cross * cross);
        if (w < 0.001) continue;
        near[found] = j;
        share[found++] = w;
        total += w;
      }
      for (let k = 0; k < found; k++) {
        const j = near[k];
        const w = share[k] / total;
        pullX[j] += w * (bx - x[j]);
        pullY[j] += w * (by - y[j]);
        weight[j] += w;
      }
    }
    const together = progress < joint;
    const sigma = together
      ? n * (0.3 - 0.22 * (progress / joint))
      : STIFF + ((SUPPLE - STIFF) * (progress - joint)) / (1 - joint);
    const span = Math.ceil((2.5 * sigma) / SAMPLE_STEP);
    let first = 0;
    for (const line of lines) {
      const last = first + line.length;
      for (let j = first; j < last; j++) {
        let wx = 0;
        let wy = 0;
        let w = 0.01;
        const from = together ? 0 : Math.max(first, j - span);
        const to = together ? count : Math.min(last, j + span + 1);
        // D'un seul tenant : voisinage dans le plan ; trait seul : voisinage le long du trait.
        for (let k = from; k < to; k++) {
          const d2 = together ? (x[k] - x[j]) ** 2 + (y[k] - y[j]) ** 2 : ((k - j) * SAMPLE_STEP) ** 2;
          const g = Math.exp(-d2 / (2 * sigma * sigma));
          wx += g * pullX[k];
          wy += g * pullY[k];
          w += g * weight[k];
        }
        all[j].x = x[j] + wx / w;
        all[j].y = y[j] + wy / w;
      }
      orient(line);
      first = last;
    }
  }
}

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;

/**
 * Centre chaque ligne dans l'encre et mesure la demi-épaisseur. Aux croisements l'encre est plus large et le milieu se
 * décale : on garde la valeur médiane du voisinage.
 */
function measure(lines: Sample[][], depth: Float32Array, n: number): void {
  for (const line of lines) {
    const raw = line.map((s) => {
      let r = 0;
      let shift = 0;
      for (const k of [0, -0.5, 0.5, -1, 1, -1.5, 1.5, -2, 2, -2.5, 2.5]) {
        const x = Math.round(s.x - s.dy * k);
        const y = Math.round(s.y + s.dx * k);
        const d = x >= 0 && y >= 0 && x < n && y < n ? depth[y * n + x] : 0;
        if (d > r) {
          r = d;
          shift = k;
        }
      }
      return { r, shift };
    });
    const typical = median(raw.map((v) => v.r).filter((r) => r > 0)) || 1;
    const moved = line.map((s, i) => {
      const near = raw.slice(Math.max(0, i - 8), i + 9).filter((v) => v.r > 0);
      const shift = median(near.map((v) => v.shift));
      return { x: s.x - s.dy * shift, y: s.y + s.dx * shift, r: Math.min(median(near.map((v) => v.r)) || typical, typical * 1.5) };
    });
    line.forEach((s, i) => Object.assign(s, moved[i]));
  }
}

/** Le recalage est sûr si les lignes sont dans l'encre et si aucun trait n'a été écrasé, étiré ou couché. */
function follows(lines: Sample[][], before: Sample[][], depth: Float32Array, n: number): boolean {
  const inked = (s: Sample) => {
    const at = Math.round(s.y) * n + Math.round(s.x);
    return [at, at - 1, at + 1, at - n, at + n].some((i) => depth[i] > 0);
  };
  const cover = lines.map((l) => l.filter(inked).length / l.length);
  const covered = lines.reduce((sum, l, i) => sum + cover[i] * l.length, 0) / lines.reduce((sum, l) => sum + l.length, 0);
  if (covered < MIN_COVER || Math.min(...cover) < MIN_STROKE_COVER) return false;
  return lines.every((line, i) => {
    const chord = (l: Sample[]) => [l[l.length - 1].x - l[0].x, l[l.length - 1].y - l[0].y];
    const [ax, ay] = chord(before[i]);
    const [bx, by] = chord(line);
    const was = Math.hypot(ax, ay);
    const is = Math.hypot(bx, by);
    // Un point ou une boucle courte change librement d'inclinaison.
    if (was < SHORT_STROKE * n) return is > 0.2 * was;
    return is > MIN_LENGTH * was && is < MAX_LENGTH * was && (ax * bx + ay * by) / (was * is) > MIN_TILT_COS;
  });
}

/**
 * Ajuste les bouts de chaque ligne à l'encre : ce qui dépasse est coupé, ce qui s'arrête trop tôt est prolongé tout droit
 * jusqu'au bout de l'encre, ou jusqu'à un autre trait qui suit la même direction.
 */
function fitEnds(lines: Sample[][], depth: Float32Array, n: number): Sample[][] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && depth[Math.round(y) * n + Math.round(x)] > 0;
  const fitted = lines.map((line) => {
    const first = line.findIndex((s) => inside(s.x, s.y));
    if (first < 0) return line;
    let last = line.length - 1;
    while (!inside(line[last].x, line[last].y)) last--;
    return last - first < 2 ? line : line.slice(first, last + 1);
  });
  return fitted.map((line, i) => {
    const others = fitted.filter((_, k) => k !== i).flat();
    const extend = (from: Sample, back: Sample): Pt[] => {
      const l = Math.hypot(from.x - back.x, from.y - back.y) || 1;
      const ux = ((from.x - back.x) / l) * FINE_STEP;
      const uy = ((from.y - back.y) / l) * FINE_STEP;
      const added: Pt[] = [];
      let [x, y] = [from.x + ux, from.y + uy];
      while (inside(x, y) && added.length * FINE_STEP < MAX_EXTENSION * n && !others.some((s) => Math.hypot(s.x - x, s.y - y) < 2 && Math.abs(s.dx * uy - s.dy * ux) < FINE_STEP / 2)) {
        added.push([x, y]);
        x += ux;
        y += uy;
      }
      return added;
    };
    const at = (k: number) => line[Math.min(line.length - 1, Math.max(0, k))];
    const pts: Pt[] = [
      ...extend(at(0), at(5)).reverse(),
      ...line.map((s) => [s.x, s.y] as Pt),
      ...extend(at(line.length - 1), at(line.length - 6)),
    ];
    return resample(pts, FINE_STEP);
  });
}

/** Encre de chaque trait, de 0 à 255 : ce qui est plus près de lui que des autres, et toute sa largeur aux croisements. */
function share(raster: GlyphRaster, lines: Sample[][]): { parts: Uint8Array[]; strayInk: number } {
  const n = raster.size;
  const parts = lines.map(() => new Uint8Array(n * n));
  const flat = lines.map((l) => ({ x: Float32Array.from(l, (s) => s.x), y: Float32Array.from(l, (s) => s.y), r: Float32Array.from(l, (s) => s.r) }));
  const boxes = flat.map(({ x, y, r }) => {
    const m = Math.max(...r);
    return [Math.min(...x) - m, Math.min(...y) - m, Math.max(...x) + m, Math.max(...y) + m];
  });
  const costs = new Float32Array(lines.length);
  let total = 0;
  let stray = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = y * n + x;
      const ink = raster.ink[at];
      if (!ink) continue;
      let best = 0;
      let bestRadius = 0;
      costs.fill(Infinity);
      for (let i = 0; i < flat.length; i++) {
        const [x0, y0, x1, y1] = boxes[i];
        // Hors de la boîte d'un trait, il est au moins à cette distance : inutile de le parcourir.
        if (Math.max(x0 - x, x - x1, y0 - y, y - y1) > Math.max(costs[best], 0) + 2) continue;
        const line = flat[i];
        let cost = Infinity;
        let radius = 0;
        for (let k = 0; k < line.x.length; k++) {
          const ex = x - line.x[k];
          const ey = y - line.y[k];
          const c = Math.sqrt(ex * ex + ey * ey) - line.r[k];
          if (c < cost) {
            cost = c;
            radius = line.r[k];
          }
        }
        costs[i] = cost;
        if (cost < costs[best] || i === 0) {
          best = i;
          bestRadius = radius;
        }
      }
      total++;
      if (costs[best] > 6 + bestRadius) stray++;
      for (let i = 0; i < flat.length; i++) {
        // Bord adouci : franc le long du trait, avec un léger recouvrement entre deux traits qui se touchent.
        const own = i === best ? 1 : Math.max(0.35 - costs[i], Math.min(TOUCH, 1 - (costs[i] - costs[best])));
        if (own > 0) parts[i][at] = Math.min(ink, Math.round(255 * Math.min(1, own)));
      }
    }
  return { parts, strayInk: total ? stray / total : 1 };
}

/** Un morceau détaché du corps de son trait est rendu au trait qu'il touche (reste d'un empattement, d'un coin). */
function reattach(parts: Uint8Array[], n: number): void {
  const pieces = parts.map((part) => {
    const seen = new Uint8Array(n * n);
    const found: number[][] = [];
    part.forEach((v, i) => {
      if (v < 64 || seen[i]) return;
      const piece = [i];
      seen[i] = 1;
      for (let k = 0; k < piece.length; k++)
        for (const o of [-1, 1, -n, n]) {
          const j = piece[k] + o;
          if (part[j] >= 64 && !seen[j]) {
            seen[j] = 1;
            piece.push(j);
          }
        }
      found.push(piece);
    });
    return found.sort((a, b) => b.length - a.length);
  });
  pieces.forEach((own, i) => {
    for (const piece of own.slice(1)) {
      const touch = parts.map((p, k) => (k === i ? 0 : piece.reduce((s, at) => s + (p[at] || p[at - 1] || p[at + 1] || p[at - n] || p[at + n] ? 1 : 0), 0)));
      const to = touch.indexOf(Math.max(...touch));
      if (!touch[to]) continue;
      for (const at of piece) {
        parts[to][at] = Math.max(parts[to][at], parts[i][at]);
        parts[i][at] = 0;
      }
    }
  });
}

const round = (v: number) => String(Math.round(v));

/** Contour (lignes brisées fermées) d'une encre de 0 à 255, coupée à mi-hauteur, dans le repère des tracés. */
function outline(part: Uint8Array, n: number): string {
  const LEVEL = 127.5;
  const unit = EM / n;
  const value = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : part[y * n + x]);
  let [x0, y0, x1, y1] = [n, n, 0, 0];
  part.forEach((v, i) => {
    if (!v) return;
    x0 = Math.min(x0, i % n);
    x1 = Math.max(x1, i % n);
    y0 = Math.min(y0, Math.floor(i / n));
    y1 = Math.max(y1, Math.floor(i / n));
  });
  const next = new Map<string, { to: string; p: Pt }>();
  for (let y = y0 - 1; y <= y1; y++)
    for (let x = x0 - 1; x <= x1; x++) {
      const c = [value(x, y), value(x + 1, y), value(x + 1, y + 1), value(x, y + 1)];
      const code = c.reduce((s, v, i) => s + (v > LEVEL ? 1 << i : 0), 0);
      if (code === 0 || code === 15) continue;
      const cut = (a: number, b: number) => (LEVEL - c[a]) / (c[b] - c[a]);
      const edge = [
        (): [string, Pt] => [`h${x},${y}`, [x + cut(0, 1), y]],
        (): [string, Pt] => [`v${x + 1},${y}`, [x + 1, y + cut(1, 2)]],
        (): [string, Pt] => [`h${x},${y + 1}`, [x + cut(3, 2), y + 1]],
        (): [string, Pt] => [`v${x},${y}`, [x, y + cut(0, 3)]],
      ];
      // L'encre reste toujours du même côté : on entre par l'arête encre→blanc, on sort par blanc→encre.
      const ins = [0, 1, 2, 3].filter((i) => c[i] > LEVEL && c[(i + 1) % 4] <= LEVEL);
      const outs = [0, 1, 2, 3].filter((i) => c[i] <= LEVEL && c[(i + 1) % 4] > LEVEL);
      ins.forEach((i, k) => {
        // Cas ambigu (deux coins opposés) : on sépare les deux coins.
        const out = ins.length === 1 ? outs[0] : outs.find((o) => (o + 1) % 4 === i) ?? outs[k];
        const [from, p] = edge[i]();
        next.set(from, { to: edge[out]()[0], p });
      });
    }
  let path = '';
  while (next.size) {
    const loop: Pt[] = [];
    let key = next.keys().next().value as string;
    for (let e = next.get(key); e; e = next.get(key)) {
      loop.push(e.p);
      next.delete(key);
      key = e.to;
    }
    const pts = simplify(loop, 0.12);
    if (pts.length > 2) path += `M${pts.map(([x, y]) => `${round((x + 0.5) * unit)},${round(TOP - (y + 0.5) * unit)}`).join('L')}Z`;
  }
  return path;
}

/** Retire les points inutiles d'une boucle (Douglas-Peucker). */
function simplify(loop: Pt[], tolerance: number): Pt[] {
  const run = (a: number, b: number): Pt[] => {
    const [p, q] = [loop[a], loop[b % loop.length]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let far = -1;
    let max = tolerance;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = loop[i];
      const d = l ? Math.abs((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / l : Math.hypot(x - p[0], y - p[1]);
      if (d > max) {
        max = d;
        far = i;
      }
    }
    return far < 0 ? [p] : [...run(a, far), ...run(far, b)];
  };
  if (loop.length < 4) return loop;
  const half = Math.floor(loop.length / 2);
  return [...run(0, half), ...run(half, loop.length)];
}

export interface FontStrokes {
  /** Contours des traits découpés ; `null` si le glyphe ne se laisse pas découper de façon sûre. */
  strokes: string[] | null;
  /** Milieu de chaque trait découpé, dans le repère des tracés : pour l'animer et le peindre. Vide si `strokes` est nul. */
  lines: number[][][];
  /** Épaisseur courante des traits de la police, dans le repère des tracés. */
  width: number;
}

/**
 * Découpe le glyphe d'une police en traits, dans l'ordre d'écriture : les lignes médianes sont rapprochées du glyphe,
 * puis chaque morceau d'encre va au trait le plus proche. `null` si la police n'a pas ce kanji.
 */
export function fontStrokes(raster: GlyphRaster, medians: StrokeData['medians']): FontStrokes | null {
  const n = raster.size;
  const unit = EM / n;
  const ink = Uint8Array.from(raster.ink, (v) => (v > 127 ? 1 : 0));
  const bones = skeleton(ink, n);
  if (bones.length === 0) return null;
  const dirs = directions(bones, n);
  const depth = distanceToWhite(ink, n);
  let width = 0;
  const agreed: { lines: Sample[][]; parts: Uint8Array[]; stray: number }[] = [];
  for (const attempt of ATTEMPTS) {
    const coarse = medians.map((m) => resample(smoothMedian(m).map(([x, y]) => [x / unit - 0.5, (TOP - y) / unit - 0.5] as Pt), SAMPLE_STEP));
    level(coarse, dirs);
    fitBox(coarse, bones);
    const before = coarse.map((l) => l.map((s) => ({ ...s })));
    register(coarse, bones, dirs, n, attempt);
    const lines = fitEnds(coarse.map((l) => resample(l.map((s) => [s.x, s.y] as Pt), FINE_STEP)), depth, n);
    measure(lines, depth, n);
    width ||= Math.round(2 * median(lines.flat().map((s) => s.r)) * unit);
    if (!follows(lines, before, depth, n)) continue;
    const { parts, strayInk } = share(raster, lines);
    reattach(parts, n);
    if (parts.some((p) => !p.some((v) => v > 127))) continue;
    if (strayInk <= MAX_STRAY) return cut(lines, parts, n, width);
    agreed.push({ lines, parts, stray: strayInk });
  }
  const strays = agreed.map((a) => a.stray);
  const worst = Math.max(...strays);
  if (agreed.length === ATTEMPTS.length && worst <= MAX_AGREED_STRAY && worst - Math.min(...strays) <= AGREEMENT) {
    return cut(agreed[0].lines, agreed[0].parts, n, width);
  }
  return { strokes: null, lines: [], width };
}

function cut(lines: Sample[][], parts: Uint8Array[], n: number, width: number): FontStrokes {
  const unit = EM / n;
  const centers = lines.map((l) =>
    l
      .filter((_, i) => i % CENTER_STEP === 0 || i === l.length - 1)
      .map((s) => [Math.round((s.x + 0.5) * unit), Math.round(TOP - (s.y + 0.5) * unit)]),
  );
  return { strokes: parts.map((p) => outline(p, n)), lines: centers, width };
}
