import { useState } from 'react';
import { scopeCards } from '../../domain/eligibility';
import { buildCalendarQueue, emptyQueueReason, type QueueInput } from '../../domain/queue';
import { go, sessionHash, SESSION_EXERCISES, type SessionExercise } from '../router';
import { EXERCISE_LABELS, selectionScope } from '../scope';
import type { AppData } from '../useAppData';
import { Placeholder } from './Placeholder';
import './screens.css';
import './launcher.css';

/** Lancer une séance : choix de l'exercice, puis séance du calendrier ou révision libre. */
export function Launcher({ data, id }: { data: AppData; id: string }) {
  const sel = selectionScope(data, id);
  const [exercise, setExercise] = useState<SessionExercise>('all');
  if (!sel) return <Placeholder title="Sélection introuvable" />;
  const input: QueueInput = {
    scope: scopeCards(sel.kanji, data.content, exercise),
    states: data.states,
    now: new Date(),
    newPerDay: data.settings.newPerDay,
    introducedToday: data.introducedToday,
    content: data.content,
  };
  const q = buildCalendarQueue(input);
  const counts = { due: q.due.length, fresh: q.fresh.length };
  const nothing = counts.due + counts.fresh === 0;
  const reason = nothing ? emptyQueueReason(input) : null;

  return (
    <main className="screen">
      <h1>{sel.name}</h1>
      <fieldset className="ex-choices">
        <legend>Exercice</legend>
        {SESSION_EXERCISES.map((e) => {
          const empty = scopeCards(sel.kanji, data.content, e).length === 0;
          return (
            <label key={e} className={`ex-choice${e === exercise ? ' on' : ''}${empty ? ' empty' : ''}`}>
              <input
                type="radio"
                name="exercice"
                aria-label={EXERCISE_LABELS[e]}
                checked={e === exercise}
                disabled={empty}
                onChange={() => setExercise(e)}
              />
              {EXERCISE_LABELS[e]}
              {empty && <span className="ex-empty">vide</span>}
            </label>
          );
        })}
      </fieldset>
      <p className="count">
        {nothing ? 'Rien à réviser pour l’instant.' : `${counts.due} dues · ${counts.fresh} nouv.`}
      </p>
      {reason && (
        <p className="note launch-why" data-testid="explication-vide">
          {reason === 'kanji-non-vus'
            ? 'Les mots arrivent une fois tous leurs kanji vus dans un autre exercice (par exemple « Lecture »).'
            : data.settings.newPerDay === 0
              ? 'Le réglage « Nouvelles cartes par jour » est à 0 : aucune nouvelle carte n’est proposée.'
              : `Les ${data.settings.newPerDay} nouvelles cartes du jour sont déjà prises (réglage « Nouvelles cartes par jour ») : les suivantes arrivent demain.`}{' '}
          « Réviser quand même » permet de s’entraîner tout de suite, sans toucher au calendrier.
        </p>
      )}
      <div className="launch-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={nothing}
          onClick={() => go(sessionHash(id, exercise, false))}
        >
          Commencer
        </button>
        <button
          type="button"
          className="btn"
          disabled={scopeCards(sel.kanji, data.content, exercise).length === 0}
          onClick={() => go(sessionHash(id, exercise, true))}
        >
          Réviser quand même
        </button>
        <a className="btn" href="#">
          Retour
        </a>
      </div>
    </main>
  );
}
