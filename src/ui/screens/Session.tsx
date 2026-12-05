import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type MouseEvent } from 'react';
import { studyDay } from '../../domain/day';
import { eligibleWords, elementOf, scopeCards } from '../../domain/eligibility';
import { buildFreeQueue } from '../../domain/freeReview';
import { applyAnswer, applyFreeAnswer, buildCalendarQueue, pickNext, type CardState } from '../../domain/queue';
import { emptyCard, intervalLabels } from '../../domain/scheduler';
import type { CardId, Exercise, Rating } from '../../domain/types';
import * as repo from '../../storage/repo';
import { storageProblem } from '../../storage/availability';
import { CardEcriture } from '../cards/CardEcriture';
import { CardKanaKanji } from '../cards/CardKanaKanji';
import { CardKanjiKana } from '../cards/CardKanjiKana';
import { CardLecture } from '../cards/CardLecture';
import { CardRappel } from '../cards/CardRappel';
import type { CardProps } from '../cards/cardProps';
import { go, sessionHash, type SessionExercise } from '../router';
import { EXERCISE_LABELS, selectionScope } from '../scope';
import type { AppData } from '../useAppData';
import { Placeholder } from './Placeholder';
import './screens.css';

/** Composant de carte par exercice. */
const CARDS: Record<Exercise, ComponentType<CardProps>> = {
  lecture: CardLecture,
  rappel: CardRappel,
  ecriture: CardEcriture,
  'kanji-kana': CardKanjiKana,
  'kana-kanji': CardKanaKanji,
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
  /** Nombre de cartes du périmètre (0 : rien à relancer). */
  scopeSize: number;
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
  const [saving, setSaving] = useState(false);
  /** Carte et rang (`carte:réponses`) déjà notés : un second appui, même via un ancien `rate`, est ignoré. */
  const rated = useRef<string | null>(null);
  /** Écriture en cours, attendue avant de quitter la séance. */
  const pending = useRef<Promise<unknown> | null>(null);
  // Le périmètre est fixé par les kanji de la sélection ; la clé évite de recalculer à chaque rendu.
  const kanjiKey = sel ? JSON.stringify([...sel.kanji]) : null;
  const kanji = useMemo(() => (kanjiKey === null ? null : new Set<string>(JSON.parse(kanjiKey))), [kanjiKey]);
  const pool = useMemo(() => (kanji ? eligibleWords(kanji, data.content) : []), [kanji, data.content]);

  const labelsFor = useCallback(
    (card: CardId | null, states: Map<CardId, CardState>, now: Date) =>
      free || card === null ? NO_LABELS : intervalLabels(states.get(card)?.fsrs ?? emptyCard(now), now),
    [free],
  );

  const start = useCallback(
    async (isAlive: () => boolean) => {
      if (!kanji) return;
      const now = new Date();
      const [states, settings, introducedToday] = await Promise.all([
        repo.allStates(),
        repo.getSettings(),
        repo.introducedOn(studyDay(now)),
      ]);
      if (!isAlive()) return;
      const scope = scopeCards(kanji, data.content, exercise);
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
      rated.current = null;
      setRun({
        states,
        remaining,
        queue,
        current,
        labels: labelsFor(current, states, now),
        answered: 0,
        scopeSize: scope.length,
      });
    },
    [kanji, data.content, exercise, free, labelsFor],
  );

  useEffect(() => {
    let alive = true;
    void start(() => alive);
    return () => {
      alive = false;
    };
  }, [start]);

  // En quittant la séance, l'accueil et le lanceur relisent la base, une fois l'écriture en cours finie.
  const reload = data.reload;
  useEffect(
    () => () => {
      void Promise.resolve(pending.current)
        .catch(() => undefined)
        .then(reload);
    },
    [reload],
  );

  const rate = async (rating: Rating) => {
    if (!run || run.current === null) return;
    const turn = `${run.current}:${run.answered}`;
    if (rated.current === turn) return;
    rated.current = turn;
    setSaving(true);
    const card = run.current;
    const now = new Date();
    try {
      const prev = run.states.get(card);
      const next = free ? applyFreeAnswer(prev, card, now) : applyAnswer(prev, card, rating, now);
      const write = repo.saveState(next, { cardId: card, at: +now, rating, free, studyDay: studyDay(now) });
      pending.current = write;
      await write;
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
    } catch (e) {
      rated.current = null;
      setError(
        storageProblem(e) === 'plein'
          ? 'La réponse n’a pas pu être enregistrée : le téléphone n’a plus de place. Libère de la place (photos, apps inutilisées), puis réessaie.'
          : 'La réponse n’a pas pu être enregistrée. Réessaie.',
      );
    } finally {
      setSaving(false);
    }
  };

  const stop = async (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    await Promise.resolve(pending.current).catch(() => undefined);
    go('');
  };

  if (!sel || !kanji) return <Placeholder title="Sélection introuvable" />;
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
          {run.scopeSize > 0 && (
            <button type="button" className="btn btn-primary" onClick={again}>
              Réviser quand même
            </button>
          )}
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
        <a className="session-stop" href="#" onClick={stop}>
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
        pool={pool}
        labels={run.labels}
        saving={saving}
        onRate={rate}
      />
    </main>
  );
}
