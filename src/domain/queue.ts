import type { ContentIndex } from '../content/index';
import { studyDay } from './day';
import { elementOf } from './eligibility';
import { answer, emptyCard, isLearning, type FsrsCard } from './scheduler';
import { KANJI_EXERCISES, WORD_EXERCISES, type CardId, type ElementId, type Exercise, type Rating } from './types';

export interface CardState {
  cardId: CardId;
  fsrs: FsrsCard;
  /** Journée d'étude de la première réponse du calendrier ; null si jamais introduite. */
  introducedOn: string | null;
  /** Réponses données, calendrier et révision libre confondus. */
  exposures: number;
}

export interface QueueInput {
  scope: CardId[];
  states: Map<CardId, CardState>;
  now: Date;
  newPerDay: number;
  /** Cartes introduites aujourd'hui dans toute l'app, pas seulement le périmètre. */
  introducedToday: CardId[];
  content: ContentIndex;
}

export function isIntroduced(state: CardState | undefined): state is CardState {
  return state != null && state.introducedOn !== null;
}

/** Échéance en millisecondes ; accepte une date relue du stockage (chaîne ou nombre). */
export function dueTime(state: CardState): number {
  return +new Date(state.fsrs.due);
}

/** Vrai si l'élément de la carte existe dans le contenu. */
export function inContent(card: CardId, content: ContentIndex): boolean {
  const { elementId } = elementOf(card);
  return content.kanji.has(elementId) || content.words.has(elementId);
}

function byDue(states: Map<CardId, CardState>) {
  return (a: CardId, b: CardId) => dueTime(states.get(a)!) - dueTime(states.get(b)!);
}

export function buildCalendarQueue(i: QueueInput): { due: CardId[]; fresh: CardId[] } {
  const { states, content } = i;
  const scope = [...new Set(i.scope)].filter((c) => inContent(c, content));
  const today = studyDay(i.now);

  const due = scope
    .filter((c) => {
      const s = states.get(c);
      if (!isIntroduced(s)) return false;
      return isLearning(s.fsrs) || studyDay(new Date(s.fsrs.due)) <= today;
    })
    .sort(byDue(states));

  const quota = Math.max(0, i.newPerDay - new Set(i.introducedToday).size);
  if (quota === 0) return { due, fresh: [] };

  const introducedElements = new Set<string>();
  for (const [card, s] of states) {
    if (isIntroduced(s)) introducedElements.add(elementOf(card).elementId);
  }
  const startedToday = new Set(i.introducedToday.map((c) => elementOf(c).elementId));

  // Exercices du périmètre encore nouveaux, par élément.
  const pending = new Map<ElementId, Set<Exercise>>();
  for (const c of scope) {
    if (isIntroduced(states.get(c))) continue;
    const { elementId, exercise } = elementOf(c);
    if (startedToday.has(elementId)) continue;
    let set = pending.get(elementId);
    if (!set) pending.set(elementId, (set = new Set()));
    set.add(exercise);
  }

  const contentOrder = new Map<ElementId, number>();
  for (const id of content.kanji.keys()) contentOrder.set(id, contentOrder.size);
  for (const id of content.words.keys()) contentOrder.set(id, contentOrder.size);

  const candidates: { card: CardId; isWord: boolean; level: number; order: number }[] = [];
  for (const [elementId, exercises] of pending) {
    const k = content.kanji.get(elementId);
    const w = content.words.get(elementId);
    if (w && !k && !w.kanji.every((kid) => introducedElements.has(kid))) continue;
    const order: readonly Exercise[] = k ? KANJI_EXERCISES : WORD_EXERCISES;
    const first = order.find((e) => exercises.has(e));
    if (!first) continue;
    candidates.push({
      card: `${elementId}#${first}`,
      isWord: !k,
      level: (k ?? w)!.level,
      order: contentOrder.get(elementId)!,
    });
  }
  candidates.sort(
    (a, b) => Number(a.isWord) - Number(b.isWord) || b.level - a.level || a.order - b.order,
  );
  return { due, fresh: candidates.slice(0, quota).map((c) => c.card) };
}

/**
 * Prochaine carte : apprentissage échu, révisions dues, nouvelles, puis apprentissage pas encore échu
 * (le plus proche d'abord). Ne modifie pas ses arguments.
 */
export function pickNext(
  remaining: { due: CardId[]; fresh: CardId[] },
  states: Map<CardId, CardState>,
  now: Date,
): CardId | null {
  const t = +now;
  const learningDue: CardId[] = [];
  const reviews: CardId[] = [];
  const waiting: CardId[] = [];
  for (const c of remaining.due) {
    const s = states.get(c);
    if (s && isLearning(s.fsrs)) (dueTime(s) <= t ? learningDue : waiting).push(c);
    else reviews.push(c);
  }
  const earliest = (cards: CardId[]) =>
    cards.reduce((best, c) => (dueTime(states.get(c)!) < dueTime(states.get(best)!) ? c : best));
  if (learningDue.length) return earliest(learningDue);
  if (reviews.length) return reviews[0];
  if (remaining.fresh.length) return remaining.fresh[0];
  if (waiting.length) return earliest(waiting);
  return null;
}

/** Réponse dans une séance du calendrier. */
export function applyAnswer(state: CardState | undefined, cardId: CardId, rating: Rating, now: Date): CardState {
  const prev = state ?? { cardId, fsrs: emptyCard(now), introducedOn: null, exposures: 0 };
  return {
    cardId,
    fsrs: answer(prev.fsrs, rating, now),
    introducedOn: prev.introducedOn ?? studyDay(now),
    exposures: prev.exposures + 1,
  };
}

/** Réponse en révision libre : compte une exposition, ne touche ni au calendrier ni à l'introduction. */
export function applyFreeAnswer(state: CardState | undefined, cardId: CardId, now: Date): CardState {
  if (!state) return { cardId, fsrs: emptyCard(now), introducedOn: null, exposures: 1 };
  return { ...state, exposures: state.exposures + 1 };
}
