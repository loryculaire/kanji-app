import { useState } from 'react';
import { scopeCards } from '../../domain/eligibility';
import { buildCalendarQueue } from '../../domain/queue';
import { go, sessionHash, type SessionExercise } from '../router';
import { EXERCISE_LABELS, EXERCISE_ORDER, selectionScope } from '../scope';
import type { AppData } from '../useAppData';
import { Placeholder } from './Placeholder';
import './screens.css';

/** Lancer une séance : choix de l'exercice, puis séance du calendrier ou révision libre. */
export function Launcher({ data, id }: { data: AppData; id: string }) {
  const sel = selectionScope(data, id);
  const [exercise, setExercise] = useState<SessionExercise>('all');
  if (!sel) return <Placeholder title="Sélection introuvable" />;
  const q = buildCalendarQueue({
    scope: scopeCards(sel.kanji, data.content, exercise),
    states: data.states,
    now: new Date(),
    newPerDay: data.settings.newPerDay,
    introducedToday: data.introducedToday,
    content: data.content,
  });
  const counts = { due: q.due.length, fresh: q.fresh.length };
  const nothing = counts.due + counts.fresh === 0;

  return (
    <main className="screen">
      <h1>{sel.name}</h1>
      <fieldset className="ex-choices">
        <legend>Exercice</legend>
        {EXERCISE_ORDER.map((e) => (
          <label key={e} className={`ex-choice${e === exercise ? ' on' : ''}`}>
            <input type="radio" name="exercice" checked={e === exercise} onChange={() => setExercise(e)} />
            {EXERCISE_LABELS[e]}
          </label>
        ))}
      </fieldset>
      <p className="count">
        {nothing ? 'Rien à réviser pour l’instant.' : `${counts.due} dues · ${counts.fresh} nouv.`}
      </p>
      <div className="launch-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={nothing}
          onClick={() => go(sessionHash(id, exercise, false))}
        >
          Commencer
        </button>
        <button type="button" className="btn" onClick={() => go(sessionHash(id, exercise, true))}>
          Réviser quand même
        </button>
        <a className="btn" href="#">
          Retour
        </a>
      </div>
    </main>
  );
}
