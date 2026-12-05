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
  /** Source de hasard pour l'ordre des nouvelles cartes (défaut : `Math.random`). */
  random?: () => number;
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

/**
 * Introduites aujourd'hui (la liste de l'appelant, complétée par les états : toute l'app), éléments déjà
 * introduits un jour, et nouvelles cartes encore permises aujourd'hui.
 */
function introductions(i: QueueInput) {
  const today = studyDay(i.now);
  const introducedTodaySet = new Set(i.introducedToday);
  const introducedElements = new Set<string>();
  for (const [card, s] of i.states) {
    if (!isIntroduced(s)) continue;
    introducedElements.add(elementOf(card).elementId);
    if (s.introducedOn === today) introducedTodaySet.add(card);
  }
  const quota = Math.max(0, i.newPerDay - introducedTodaySet.size);
  return { introducedTodaySet, introducedElements, quota };
}

/** Vrai si tous les kanji du mot ont été introduits (une carte de chacun déjà répondue au calendrier). */
function wordUnlocked(kanji: string[], introducedElements: ReadonlySet<string>): boolean {
  return kanji.every((kid) => introducedElements.has(kid));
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

  const { introducedTodaySet, introducedElements, quota } = introductions(i);
  if (quota === 0) return { due, fresh: [] };
  const startedToday = new Set([...introducedTodaySet].map((c) => elementOf(c).elementId));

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

  // Tirage au sort au sein d'un même rang (kanji ou mot, niveau) : l'ordre du contenu ne départage
  // que les ex æquo, pour qu'une sélection ne commence pas toujours par les mêmes kanji.
  const random = i.random ?? Math.random;
  const candidates: { card: CardId; isWord: boolean; level: number; draw: number; order: number }[] = [];
  for (const [elementId, exercises] of pending) {
    const k = content.kanji.get(elementId);
    const w = content.words.get(elementId);
    if (w && !k && !wordUnlocked(w.kanji, introducedElements)) continue;
    const order: readonly Exercise[] = k ? KANJI_EXERCISES : WORD_EXERCISES;
    const first = order.find((e) => exercises.has(e));
    if (!first) continue;
    candidates.push({
      card: `${elementId}#${first}`,
      isWord: !k,
      level: (k ?? w)!.level,
      draw: random(),
      order: contentOrder.get(elementId)!,
    });
  }
  candidates.sort(
    (a, b) => Number(a.isWord) - Number(b.isWord) || b.level - a.level || a.draw - b.draw || a.order - b.order,
  );
  return { due, fresh: candidates.slice(0, quota).map((c) => c.card) };
}

/**
 * Pourquoi une file du calendrier ne propose aucune nouvelle carte, pour l'expliquer au lanceur :
 * - 'quota' : le quota de nouvelles cartes du jour est atteint alors qu'il reste des cartes jamais vues ;
 * - 'kanji-non-vus' : des cartes de mots attendent que tous leurs kanji aient été vus ;
 * - null : rien de particulier (tout est vu et à jour, ou le périmètre est vide).
 */
export function emptyQueueReason(i: QueueInput): 'quota' | 'kanji-non-vus' | null {
  const scope = [...new Set(i.scope)].filter((c) => inContent(c, i.content) && !isIntroduced(i.states.get(c)));
  if (scope.length === 0) return null;
  const { introducedElements, quota } = introductions(i);
  if (quota === 0) return 'quota';
  const waiting = scope.some((c) => {
    const w = i.content.words.get(elementOf(c).elementId);
    return w !== undefined && !i.content.kanji.has(w.id) && !wordUnlocked(w.kanji, introducedElements);
  });
  return waiting ? 'kanji-non-vus' : null;
}

/**
 * Prochaine carte de la séance, ou `null` quand elle est terminée. Ne modifie pas ses arguments.
 *
 * Contrat : l'appelant peut garder le même `remaining` (celui de `buildCalendarQueue`) pendant toute
 * la séance et ne mettre à jour que `states`. Chaque carte de `remaining.due ∪ remaining.fresh` est
 * classée d'après son état courant, pas d'après sa liste :
 * - introduite et en (ré)apprentissage : apprentissage, échu si `due <= now`, sinon en attente ;
 * - introduite, hors apprentissage : révision si la journée d'étude de son échéance est aujourd'hui
 *   ou avant, sinon terminée pour cette séance ;
 * - non introduite : nouvelle si elle est dans `remaining.fresh` (ignorée si elle est dans `due`).
 *
 * Ordre de service : apprentissage échu (échéance la plus ancienne d'abord), révisions (échéance
 * croissante), nouvelles (ordre de `remaining.fresh`), apprentissage en attente (le plus proche d'abord).
 */
export function pickNext(
  remaining: { due: CardId[]; fresh: CardId[] },
  states: Map<CardId, CardState>,
  now: Date,
): CardId | null {
  const t = +now;
  const today = studyDay(now);
  const learningDue: CardId[] = [];
  const reviews: CardId[] = [];
  const waiting: CardId[] = [];
  let firstNew: CardId | null = null;
  const seen = new Set<CardId>();
  for (const c of [...remaining.due, ...remaining.fresh]) {
    if (seen.has(c)) continue;
    seen.add(c);
    const s = states.get(c);
    if (!isIntroduced(s)) continue;
    if (isLearning(s.fsrs)) (dueTime(s) <= t ? learningDue : waiting).push(c);
    else if (studyDay(new Date(s.fsrs.due)) <= today) reviews.push(c);
  }
  for (const c of remaining.fresh) {
    if (!isIntroduced(states.get(c))) {
      firstNew = c;
      break;
    }
  }
  const earliest = (cards: CardId[]) =>
    cards.reduce((best, c) => (dueTime(states.get(c)!) < dueTime(states.get(best)!) ? c : best));
  if (learningDue.length) return earliest(learningDue);
  if (reviews.length) return earliest(reviews);
  if (firstNew !== null) return firstNew;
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
