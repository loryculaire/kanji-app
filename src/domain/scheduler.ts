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

/** Accepte une carte relue du stockage (dates en chaînes ou nombres) ; remonte `now` si l'horloge a reculé. */
function prepare(card: FsrsCard | CardInput, now: Date): { input: CardInput; at: Date } {
  const last = card.last_review == null ? null : new Date(card.last_review);
  const at = last && +last > +now ? last : now;
  return { input: card as CardInput, at };
}

export function answer(card: FsrsCard | CardInput, rating: Rating, now: Date): FsrsCard {
  const { input, at } = prepare(card, now);
  const next = scheduler.next(input, at, GRADES[rating]).card;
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
  const min = ms / 60_000;
  if (min < 1) return '1 min';
  if (min < 60) return `${Math.max(1, Math.round(min))} min`;
  const h = min / 60;
  if (h < 24) return `${Math.round(h)} h`;
  const d = h / 24;
  if (d < 30) return `${Math.round(d)} j`;
  if (d < 365) return `${Math.max(1, Math.round(d / 30))} mois`;
  const y = Math.max(1, Math.round(d / 365));
  return `${y} ${y > 1 ? 'ans' : 'an'}`;
}
