import { feltStrokes, feltWidth } from '../../domain/feltStrokes';
import { fontStrokes, type GlyphRaster } from '../../domain/fontStrokes';
import { penStrokes } from '../../domain/penStrokes';
import type { StrokeData } from '../../domain/types';
import { readStrokeStyle } from '../kanjiFont';
import { cssVar } from '../theme';

export interface TraceModel {
  /**
   * Dessin du kanji, trait par trait. Ses lignes médianes suivent le dessin : hanzi-writer peint chaque trait dans une bande
   * autour d'elles, et couperait un glyphe éloigné des lignes d'origine (心 en mincho).
   */
  data: StrokeData;
  /** Épaisseur de ses traits dans le repère des tracés (1024 unités), que le doigt reprend ; absente au pinceau et au stylo. */
  width?: number;
}

/** Côté de l'image où le glyphe est dessiné pour être découpé en traits. */
const RASTER = 256;
const EM = 1024;
const TOP = 900;
/** Une police qui n'arrive pas ne bloque pas la carte : le kanji est alors dessiné au pinceau. */
const FONT_TIMEOUT_MS = 2500;
/** Épaisseurs plausibles pour un kanji que la découpe a refusé. */
const MIN_WIDTH = 36;
const MAX_WIDTH = 100;

/** Boîte des tracés d'origine : le glyphe y prend place, pour que le doigt suive les mêmes endroits. */
function boundsOf(data: StrokeData) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const stroke of data.strokes) {
    for (const m of stroke.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)) {
      xs.push(Number(m[1]));
      ys.push(TOP - Number(m[2]));
    }
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** Dessine le glyphe dans la boîte des tracés, sans le déformer. */
function rasterize(char: string, family: string, data: StrokeData): GlyphRaster | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = RASTER;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = `${RASTER}px ${family}`;
  const m = ctx.measureText(char);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(width > 0 && height > 0)) return null;
  const k = RASTER / EM;
  const box = boundsOf(data);
  const scale = Math.min(((box.right - box.left) * k) / width, ((box.bottom - box.top) * k) / height, 1.15);
  const x = ((box.left + box.right) / 2) * k - (scale * (m.actualBoundingBoxRight - m.actualBoundingBoxLeft)) / 2;
  const y = ((box.top + box.bottom) / 2) * k - (scale * (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent)) / 2;
  ctx.setTransform(scale, 0, 0, scale, x, y);
  ctx.fillText(char, 0, 0);
  const rgba = ctx.getImageData(0, 0, RASTER, RASTER).data;
  return { size: RASTER, ink: Uint8Array.from({ length: RASTER * RASTER }, (_, i) => rgba[i * 4 + 3]) };
}

async function fontModel(char: string, data: StrokeData, family: string): Promise<TraceModel> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('police trop longue à charger')), FONT_TIMEOUT_MS);
  });
  try {
    await Promise.race([document.fonts.load(`${RASTER}px ${family}`, char), late]);
  } finally {
    clearTimeout(timer);
  }
  const raster = rasterize(char, family, data);
  const cut = raster && fontStrokes(raster, data.medians);
  if (!cut) return { data };
  if (cut.strokes) return { data: { strokes: cut.strokes, medians: cut.lines }, width: cut.width };
  // Forme trop différente des tracés (逸 et son point en moins) : trait régulier, à l'épaisseur de la police.
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, cut.width));
  return { data: penStrokes(data, width), width };
}

/** Dernier kanji découpé par police : la correction, « Recommencer » et la comparaison redemandent le même. */
const cache = new Map<string, Promise<TraceModel>>();
const CACHE_SIZE = 24;

/** Dessin du kanji à tracer selon les réglages « Style des kanji à tracer » et « Police des kanji ». Ne rejette jamais. */
export function traceModel(char: string, data: StrokeData): Promise<TraceModel> {
  const style = readStrokeStyle();
  if (style === 'pinceau') return Promise.resolve({ data });
  if (style === 'stylo') return Promise.resolve({ data: penStrokes(data) });
  if (style === 'feutre') return Promise.resolve({ data: feltStrokes(data), width: feltWidth(data.medians) });
  const family = cssVar('--font-kanji');
  const key = `${char}|${family}`;
  let model = cache.get(key);
  if (!model) {
    model = fontModel(char, data, family).catch(() => {
      cache.delete(key);
      return { data };
    });
    cache.set(key, model);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  }
  return model;
}
