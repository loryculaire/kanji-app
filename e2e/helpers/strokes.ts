import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CDPSession, Page } from '@playwright/test';

export type Point = { x: number; y: number };

type StrokeData = { strokes: string[]; medians: number[][][] };
let allStrokes: Record<string, StrokeData> | null = null;

/** Données de tracé d'un kanji, lues dans le contenu généré de l'app (celles que l'app utilise). */
export function strokeData(char: string): StrokeData {
  if (!allStrokes) {
    const dir = join(process.cwd(), 'src', 'content', 'data');
    allStrokes = {};
    for (const f of readdirSync(dir).filter((n) => /^strokes-\d\.json$/.test(n))) {
      Object.assign(allStrokes, JSON.parse(readFileSync(join(dir, f), 'utf8')));
    }
  }
  const data = allStrokes[char];
  if (!data) throw new Error(`pas de données de tracé pour ${char}`);
  return data;
}

const sessions = new WeakMap<Page, Promise<CDPSession>>();
function cdp(page: Page): Promise<CDPSession> {
  let s = sessions.get(page);
  if (!s) {
    s = page.context().newCDPSession(page);
    sessions.set(page, s);
  }
  return s;
}

/** Envoie un vrai événement tactile (un seul doigt) au navigateur. */
export async function touch(page: Page, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', p?: Point) {
  const session = await cdp(page);
  const touchPoints = p ? [{ x: p.x, y: p.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] : [];
  await session.send('Input.dispatchTouchEvent', { type, touchPoints });
}

/**
 * Rectangle de la zone de tracé et marge interne de hanzi-writer, en pixels d'écran. La zone peut avoir
 * changé de taille depuis la création du writer (`data-size`) : la marge suit alors la même échelle.
 */
export async function zoneGeometry(page: Page) {
  const zone = page.getByTestId('zone-trace');
  const box = await zone.boundingBox();
  if (!box) throw new Error('zone de tracé invisible');
  const created = Number((await zone.getAttribute('data-size')) ?? '0');
  const scale = created > 0 ? Math.min(box.width, box.height) / created : 1;
  const padding = Number((await zone.getAttribute('data-padding')) ?? '0') * scale;
  return { box, padding };
}

/** Convertit un point du modèle (repère hanzi-writer 1024, y vers le haut) en coordonnées écran. */
export function modelToScreen(p: number[], box: { x: number; y: number; width: number; height: number }, padding: number): Point {
  const size = Math.min(box.width, box.height);
  const scale = (size - 2 * padding) / 1024;
  const xOffset = padding;
  const yOffset = padding + 124 * scale;
  return { x: box.x + p[0] * scale + xOffset, y: box.y + size - yOffset - p[1] * scale };
}

/** Point de la zone donné en fractions de sa largeur et de sa hauteur. */
export async function zonePoint(page: Page, fx: number, fy: number): Promise<Point> {
  const { box } = await zoneGeometry(page);
  return { x: box.x + fx * box.width, y: box.y + fy * box.height };
}

/** Densifie un tracé pour que les touchmove se suivent tous les quelques pixels, comme un vrai doigt. */
function densify(points: Point[], step = 6): Point[] {
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/** Pose le doigt, suit le tracé, puis termine le geste comme demandé (ou le laisse en cours). */
export async function touchPath(page: Page, points: Point[], end: 'end' | 'cancel' | 'none' = 'end') {
  const path = densify(points);
  await touch(page, 'touchStart', path[0]);
  for (const p of path.slice(1)) await touch(page, 'touchMove', p);
  if (end === 'end') await touch(page, 'touchEnd');
  if (end === 'cancel') await touch(page, 'touchCancel');
}

/** Rejoue une médiane du modèle en événements tactiles dans la zone de tracé. */
export async function drawStroke(page: Page, median: number[][]) {
  const { box, padding } = await zoneGeometry(page);
  await touchPath(page, median.map((p) => modelToScreen(p, box, padding)));
}

/** Début de trait interrompu par le système : touchstart, deux touchmove, puis touchcancel. */
export async function cancelMidStroke(page: Page) {
  const a = await zonePoint(page, 0.82, 0.86);
  const b = await zonePoint(page, 0.88, 0.8);
  const c = await zonePoint(page, 0.94, 0.74);
  await touch(page, 'touchStart', a);
  await touch(page, 'touchMove', b);
  await touch(page, 'touchMove', c);
  await touch(page, 'touchCancel');
}
