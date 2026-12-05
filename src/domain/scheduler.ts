import { createEmptyCard, fsrs, generatorParameters, Rating as R, State } from 'ts-fsrs';
import type { Card, CardInput, Grade } from 'ts-fsrs';
import type { Rating } from './types';

export type FsrsCard = Card;

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
    enable_short_term: true,
    enable_fuzz: false,
  }),
);

const GRADES: Record<Rating, Grade> = { again: R.Again, hard: R.Hard, good: R.Good, easy: R.Easy };
const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy'];

export function emptyCard(now: Date): FsrsCard {
  return createEmptyCard(now);
}

/** Accepte une carte relue du stockage (dates en chaînes ou nombres) ; si l'horloge a reculé, répond comme si la dernière révision avait lieu à `now`. */
function prepare(card: FsrsCard | CardInput, now: Date): CardInput {
  if (card.last_review == null) return card as CardInput;
  const last = new Date(card.last_review);
  return { ...card, last_review: +last > +now ? new Date(now) : last } as CardInput;
}

export function answer(card: FsrsCard | CardInput, rating: Rating, now: Date): FsrsCard {
  const next = scheduler.next(prepare(card, now), now, GRADES[rating]).card;
  return +next.due < +now ? { ...next, due: new Date(now) } : next;
}

export function intervalLabels(card: FsrsCard | CardInput, now: Date): Record<Rating, string> {
  const out = {} as Record<Rating, string>;
  for (const r of RATINGS) out[r] = formatDelay(+answer(card, r, now).due - +now);
  return out;
}

export function isLearning(card: FsrsCard): boolean {
  return card.state === State.Learning || card.state === State.Relearning;
}

export function formatDelay(ms: number): string {
  if (!Number.isFinite(ms)) return '1 min';
  const min = ms / 60_000;
  if (min < 1) return '1 min';
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(min / 1440);
  if (d < 30) return `${d} j`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} mois`;
  const y = Math.max(1, Math.round(min / 1440 / 365));
  return `${y} ${y > 1 ? 'ans' : 'an'}`;
}
