import type { StrokeData } from './types';

type Pt = [number, number];

/** Épaisseur du trait « stylo », dans le repère des tracés (1024 unités de côté). */
export const PEN_WIDTH = 44;
/** Au-delà de cet angle entre deux segments, le coin reste net (crochet, angle d'un cadre) au lieu d'être arrondi. */
const SHARP_TURN_DEG = 50;
/** Limite relevée pour le bas arrondi de 七 ou 儿, suivi d'une remontée : une courbe, pas un coin. */
const BOWL_TURN_DEG = 70;
/** Attaque du pinceau au début d'un trait : segment court, qui tourne avant le corps du trait. */
const ENTRY_TICK = 110;
const ENTRY_TURN_DEG = 12;
/** Un début plus long que cela, à plat ou montant, avant un virage vers le bas : vrai segment horizontal (haut de 月), pas une attaque. */
const FLAT_START = 45;
const FLAT_SLOPE = -0.27;
/**
 * Début qui descend assez raide avant un virage vers la droite : c'est un montant (亡, 匕, 心), pas une attaque.
 * Plus il est long, moins la pente exigée est forte ; s'il rebrousse chemin, c'est presque toujours une attaque (氵).
 */
const UPRIGHT_LENGTH = 60;
const LONG_UPRIGHT_LENGTH = 90;
const UPRIGHT_SLOPE = 1.5;
const LONG_UPRIGHT_SLOPE = 0.7;
const TURN_BACK_SLOPE = 5;
/** Appui du pinceau à la fin d'un trait horizontal : le bout retombe un peu. */
const EXIT_PRESS = 130;
const EXIT_PRESS_TURN_DEG = 50;
/** Dernier segment minuscule qui tourne nettement : appui aussi. Les vrais crochets de fin sont plus longs. */
const EXIT_TICK = 50;
const TICK_TURN_DEG = 40;
/** Pied d'un trait vertical (côté droit de 白) : la ligne médiane part à gauche puis revient, sur deux petits segments. */
const FOOT_LENGTH = 100;
const FOOT_TURN_DEG = 12;
const FOOT_BACK_MAX_DEG = 75;
/** Une attaque ou un appui est bien plus court que le corps du trait ; sinon c'est une vraie courbe (point, virgule). */
const BODY_RATIO = 1.5;
/** Coin coupé en biseau par la ligne médiane : virages de même sens, très rapprochés, qui forment ensemble un angle net. */
const BEVEL_GAP = 95;
/** Plus serré quand le trait tourne vers la droite puis remonte : un bas arrondi suivi d'un crochet n'est pas un biseau. */
const BEVEL_GAP_LEFT_TURN = 50;
const BEVEL_MIN_TURN_DEG = 10;
const CORNER_MIN_DEG = 60;
const CORNER_MAX_DEG = 175;
/** Le coin reconstruit ne s'éloigne pas plus que cela du biseau : au-delà il sortirait du trait de pinceau. */
const CORNER_REACH = 60;
const SUBDIVISIONS = 6;
/** Côtés du polygone qui dessine un bout rond : 12 au stylo, davantage pour un trait plus épais. */
const capSides = (width: number) => 4 * Math.ceil(width / 15);

const sub = (a: Pt, b: Pt): Pt => [b[0] - a[0], b[1] - a[1]];
const len = (v: Pt) => Math.hypot(v[0], v[1]);

/** Angle signé entre deux segments qui se suivent, en degrés (positif : sens inverse des aiguilles d'une montre). */
function turnDeg(a: Pt, b: Pt, c: Pt): number {
  const u = sub(a, b);
  const v = sub(b, c);
  return (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;
}

/** Longueur du corps du trait à partir de `pts[1]`, jusqu'au premier coin net. */
function bodyLength(pts: Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    total += len(sub(pts[i], pts[i + 1]));
    if (i < pts.length - 2 && Math.abs(turnDeg(pts[i], pts[i + 1], pts[i + 2])) > SHARP_TURN_DEG) break;
  }
  return total;
}

/** Remet le premier segment dans l'axe du suivant : le trait part droit et garde son étendue. */
function straightenStart(pts: Pt[]): Pt[] {
  const [p0, p1, p2] = pts;
  const axis = sub(p1, p2);
  const l = len(axis);
  const back = sub(p0, p1);
  const reach = (back[0] * axis[0] + back[1] * axis[1]) / l;
  if (reach <= 0) return pts.slice(1);
  return [[p1[0] - (axis[0] / l) * reach, p1[1] - (axis[1] / l) * reach], ...pts.slice(2)];
}

const straightenEnd = (pts: Pt[]): Pt[] => straightenStart([...pts].reverse()).reverse();

function hasEntryTick(pts: Pt[]): boolean {
  if (pts.length < 3) return false;
  const first = len(sub(pts[0], pts[1]));
  const turn = turnDeg(pts[0], pts[1], pts[2]);
  const [dx, dy] = sub(pts[0], pts[1]);
  const flat = turn < 0 && first > FLAT_START && dx > 0 && dy > FLAT_SLOPE * dx;
  const slope = turn > 90 ? TURN_BACK_SLOPE : first > LONG_UPRIGHT_LENGTH ? LONG_UPRIGHT_SLOPE : UPRIGHT_SLOPE;
  const upright = turn > 0 && first > UPRIGHT_LENGTH && -dy > slope * Math.abs(dx);
  return !flat && !upright && first < ENTRY_TICK && Math.abs(turn) > ENTRY_TURN_DEG && bodyLength(pts) > BODY_RATIO * first;
}

/** Indice du point où commence le pied d'un trait vertical, ou -1. */
function footStart(pts: Pt[]): number {
  const n = pts.length;
  if (n < 4) return -1;
  const [b, c, d] = pts.slice(-3);
  const back = turnDeg(b, c, d);
  if (back < FOOT_TURN_DEG || back > FOOT_BACK_MAX_DEG || len(sub(c, d)) > FOOT_LENGTH || d[1] >= c[1]) return -1;
  // Le départ vers la gauche se fait en un ou deux petits segments.
  for (let i = n - 3; i >= Math.max(1, n - 4); i--) {
    if (len(sub(pts[i], pts[i + 1])) > FOOT_LENGTH) return -1;
    const leave = turnDeg(pts[i - 1], pts[i], pts[i + 1]);
    if (leave > 0 || leave < -TICK_TURN_DEG) return -1;
    const body = sub(pts[i - 1], pts[i]);
    if (body[1] < 0 && len(body) > BODY_RATIO * FOOT_LENGTH) return i;
  }
  return -1;
}

/** Les lignes médianes suivent le pinceau : attaque de biais au début, appui à la fin. Un stylo n'en fait pas. */
function straightenEnds(median: Pt[]): Pt[] {
  let pts = median;
  while (hasEntryTick(pts)) pts = straightenStart(pts);
  const foot = footStart(pts);
  if (foot > 0) pts = straightenEnd([...pts.slice(0, foot + 1), pts[pts.length - 1]]);
  if (pts.length > 2) {
    const [a, b, c] = pts.slice(-3);
    const last = len(sub(b, c));
    const turn = turnDeg(a, b, c);
    const axis = sub(a, b);
    const horizontal = axis[0] > 0 && Math.abs(axis[1]) < axis[0] / 2;
    const press = horizontal && last < EXIT_PRESS && turn < 0 && turn > -EXIT_PRESS_TURN_DEG;
    const tick = last < EXIT_TICK && Math.abs(turn) > TICK_TURN_DEG;
    if ((press || tick) && bodyLength([...pts].reverse()) > BODY_RATIO * last) pts = straightenEnd(pts);
  }
  return pts;
}

/** Point où se coupent la droite a→b prolongée après b et la droite c→d prolongée avant c. */
function meet(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const u = sub(a, b);
  const v = sub(c, d);
  const w = sub(b, c);
  const det = u[0] * v[1] - u[1] * v[0];
  if (det === 0) return null;
  const t = (w[0] * v[1] - w[1] * v[0]) / det;
  const s = (w[0] * u[1] - w[1] * u[0]) / det;
  return t >= 0 && s <= 0 ? [b[0] + u[0] * t, b[1] + u[1] * t] : null;
}

/** Virage vers la droite puis remontée (七, 儿, 匕) : le bas est une vraie courbe, pas un coin. */
function isBowl(pts: Pt[], i: number, j: number): boolean {
  if (turnDeg(pts[i - 1], pts[i], pts[i + 1]) < 0) return false;
  let rise = 0;
  for (let k = j + 1; k < pts.length - 1; k++) rise += turnDeg(pts[k - 1], pts[k], pts[k + 1]);
  return rise > SHARP_TURN_DEG;
}

/** Rend un seul angle net aux coins que la ligne médiane coupe en deux ou trois petits virages. */
function rebuildCorners(pts: Pt[]): Pt[] {
  const out: Pt[] = [pts[0]];
  let i = 1;
  while (i < pts.length - 1) {
    const first = turnDeg(pts[i - 1], pts[i], pts[i + 1]);
    const gap = first > 0 ? BEVEL_GAP_LEFT_TURN : BEVEL_GAP;
    let total = first;
    let j = i;
    while (j + 1 < pts.length - 1 && len(sub(pts[j], pts[j + 1])) < gap) {
      const next = turnDeg(pts[j], pts[j + 1], pts[j + 2]);
      if (Math.min(next * Math.sign(first), Math.abs(first)) < BEVEL_MIN_TURN_DEG) break;
      total += next;
      j++;
    }
    const angle = Math.abs(total);
    const bevel = j > i && angle > CORNER_MIN_DEG && angle < CORNER_MAX_DEG && !isBowl(pts, i, j);
    const corner = bevel ? meet(pts[i - 1], pts[i], pts[j], pts[j + 1]) : null;
    if (corner) {
      const middle: Pt = [(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2];
      const reach = sub(middle, corner);
      const k = Math.min(1, CORNER_REACH / len(reach));
      out.push([middle[0] + reach[0] * k, middle[1] + reach[1] * k]);
      i = j + 1;
    } else {
      out.push(pts[i]);
      i++;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Courbe de Catmull-Rom « centripète » (sans dépassement près des points serrés) passant par tous les points d'un tronçon sans coin net. */
function smoothRun(run: Pt[]): Pt[] {
  if (run.length < 3) return run;
  const mirror = (p: Pt, q: Pt): Pt => [2 * p[0] - q[0], 2 * p[1] - q[1]];
  const all = [mirror(run[0], run[1]), ...run, mirror(run[run.length - 1], run[run.length - 2])];
  const out: Pt[] = [run[0]];
  for (let i = 1; i < all.length - 2; i++) {
    const [p0, p1, p2, p3] = all.slice(i - 1, i + 3);
    const d1 = Math.sqrt(len(sub(p0, p1)));
    const d2 = Math.sqrt(len(sub(p1, p2)));
    const d3 = Math.sqrt(len(sub(p2, p3)));
    // Tangentes en p1 et p2, ramenées à la durée du segment.
    const m1 = (k: 0 | 1) => d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2);
    const m2 = (k: 0 | 1) => d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3);
    for (let s = 1; s <= SUBDIVISIONS; s++) {
      const t = s / SUBDIVISIONS;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k: 0 | 1) =>
        (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1(k) + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m2(k);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

/** Ligne médiane adoucie : bouts redressés, courbes lissées, coins nets gardés. */
export function smoothMedian(median: number[][]): Pt[] {
  const raw = median.map((p) => [p[0], p[1]] as Pt).filter((p, i, all) => i === 0 || len(sub(all[i - 1], p)) > 0);
  if (raw.length < 3) return raw;
  const pts = rebuildCorners(straightenEnds(raw));
  const out: Pt[] = [];
  let run: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    const corner = i < pts.length - 1 && Math.abs(turnDeg(pts[i - 1], pts[i], pts[i + 1])) > (isBowl(pts, i, i) ? BOWL_TURN_DEG : SHARP_TURN_DEG);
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
  const sides = capSides(width);
  const parts: string[] = [];
  const disc = (c: Pt) =>
    polygon(Array.from({ length: sides }, (_, i) => {
      const a = (2 * Math.PI * i) / sides;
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
