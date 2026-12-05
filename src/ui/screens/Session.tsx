import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { studyDay } from '../../domain/day';
import { eligibleWords, elementOf, scopeCards } from '../../domain/eligibility';
import { buildFreeQueue } from '../../domain/freeReview';
import { applyAnswer, applyFreeAnswer, buildCalendarQueue, pickNext, type CardState } from '../../domain/queue';
import { emptyCard, intervalLabels } from '../../domain/scheduler';
import type { CardId, Exercise, Rating } from '../../domain/types';
import * as repo from '../../storage/repo';
import { CardLecture } from '../cards/CardLecture';
import { CardKanjiKana } from '../cards/CardKanjiKana';
import { CardProvisoire } from '../cards/CardProvisoire';
import { CardRappel } from '../cards/CardRappel';
import type { CardProps } from '../cards/cardProps';
import { go, sessionHash, type SessionExercise } from '../router';
import { EXERCISE_LABELS, selectionScope } from '../scope';
import type { AppData } from '../useAppData';
import { Placeholder } from './Placeholder';
import './screens.css';

/** Composant de carte par exercice ; les cartes provisoires seront remplacées aux tâches suivantes. */
const CARDS: Record<Exercise, ComponentType<CardProps>> = {
  lecture: CardLecture,
  rappel: CardRappel,
  ecriture: CardProvisoire,
  'kanji-kana': CardKanjiKana,
  'kana-kanji': CardProvisoire,
};

const NO_LABELS: Record<Rating, string> = { again: '', hard: '', good: '', easy: '' };

interface Run {
  states: Map<CardId, CardState>;
  /** Calendrier : file construite au début, gardée telle quelle (voir `pickNext`). */
  remaining: { due: CardId[]; fresh: CardId[] };
  /** Révision libre : cartes restantes, la carte courante en tête. */
  queue: CardId[];
  current: CardId | null;
  labels: Record<Rating, string>;
  answered: number;
}

interface Props {
  data: AppData;
  selectionId: string;
  exercise: SessionExercise;
  free: boolean;
}

/**
 * Une séance. Chaque réponse est enregistrée aussitôt ; la séance se reconstruit depuis la base à
 * l'ouverture, donc un rechargement ne perd rien. L'heure vient de `new Date()` au moment de chaque action.
 */
export function Session({ data, selectionId, exercise, free }: Props) {
  const sel = selectionScope(data, selectionId);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const kanjiKey = sel ? [...sel.kanji].join('') : null;

  const labelsFor = useCallback(
    (card: CardId | null, states: Map<CardId, CardState>, now: Date) =>
      free || card === null ? NO_LABELS : intervalLabels(states.get(card)?.fsrs ?? emptyCard(now), now),
    [free],
  );

  const start = useCallback(
    async (isAlive: () => boolean) => {
      if (!sel) return;
      const now = new Date();
      const [states, settings, introducedToday] = await Promise.all([
        repo.allStates(),
        repo.getSettings(),
        repo.introducedOn(studyDay(now)),
      ]);
      if (!isAlive()) return;
      const scope = scopeCards(sel.kanji, data.content, exercise);
      let remaining = { due: [] as CardId[], fresh: [] as CardId[] };
      let queue: CardId[] = [];
      let current: CardId | null;
      if (free) {
        queue = buildFreeQueue(scope, states, data.content);
        current = queue[0] ?? null;
      } else {
        remaining = buildCalendarQueue({
          scope,
          states,
          now,
          newPerDay: settings.newPerDay,
          introducedToday,
          content: data.content,
        });
        current = pickNext(remaining, states, now);
      }
      setRun({ states, remaining, queue, current, labels: labelsFor(current, states, now), answered: 0 });
    },
    // Le périmètre est fixé à l'ouverture : seuls les kanji de la sélection et l'exercice comptent.
    [kanjiKey, exercise, free, labelsFor],
  );

  useEffect(() => {
    let alive = true;
    void start(() => alive);
    return () => {
      alive = false;
    };
  }, [start]);

  // En quittant la séance, l'accueil et le lanceur relisent la base.
  const reload = data.reload;
  useEffect(() => () => void reload(), [reload]);

  const rate = async (rating: Rating) => {
    if (busy.current || !run || run.current === null) return;
    busy.current = true;
    const card = run.current;
    const now = new Date();
    try {
      const prev = run.states.get(card);
      const next = free ? applyFreeAnswer(prev, card, now) : applyAnswer(prev, card, rating, now);
      await repo.saveState(next, { cardId: card, at: +now, rating, free, studyDay: studyDay(now) });
      const states = new Map(run.states).set(card, next);
      let queue = run.queue;
      let current: CardId | null;
      if (free) {
        queue = rating === 'again' ? [...queue.slice(1), card] : queue.slice(1);
        current = queue[0] ?? null;
      } else {
        current = pickNext(run.remaining, states, now);
      }
      setError(null);
      setRun({ ...run, states, queue, current, labels: labelsFor(current, states, now), answered: run.answered + 1 });
    } catch {
      setError('La réponse n’a pas pu être enregistrée. Réessaie.');
    } finally {
      busy.current = false;
    }
  };

  if (!sel) return <Placeholder title="Sélection introuvable" />;
  const title = `${sel.name} · ${EXERCISE_LABELS[exercise]}${free ? ' · libre' : ''}`;
  if (!run) {
    return (
      <main className="screen">
        <p className="session-title">{title}</p>
      </main>
    );
  }

  if (run.current === null) {
    const again = () => {
      if (free) void start(() => true);
      else go(sessionHash(selectionId, exercise, true));
    };
    return (
      <main className="screen">
        <p className="session-title">{title}</p>
        <h1>{run.answered > 0 ? 'Séance terminée' : 'Rien à réviser'}</h1>
        {run.answered > 0 && (
          <p className="count">
            {run.answered} {run.answered > 1 ? 'réponses' : 'réponse'}
          </p>
        )}
        <div className="launch-actions">
          <button type="button" className="btn btn-primary" onClick={again}>
            Réviser quand même
          </button>
          <a className="btn" href="#">
            Accueil
          </a>
        </div>
      </main>
    );
  }

  const { elementId, exercise: cardExercise } = elementOf(run.current);
  const Card = CARDS[cardExercise];
  return (
    <main className="screen">
      <div className="session-head">
        <span className="session-title">{title}</span>
        <a className="session-stop" href="#">
          Arrêter
        </a>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Card
        key={`${run.current}:${run.answered}`}
        elementId={elementId}
        exercise={cardExercise}
        content={data.content}
        pool={eligibleWords(sel.kanji, data.content)}
        labels={run.labels}
        onRate={rate}
      />
    </main>
  );
}
