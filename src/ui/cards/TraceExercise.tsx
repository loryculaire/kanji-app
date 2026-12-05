import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TracePart, TracePlan } from '../../domain/tracePlan';
import { suggestRatingForAll } from '../../domain/tracingGrade';
import type { Rating } from '../../domain/types';
import { DEFAULT_SETTINGS, type Settings } from '../../storage/db';
import * as repo from '../../storage/repo';
import { TracingCompare } from '../tracing/TracingCompare';
import { TracingFree } from '../tracing/TracingFree';
import { TracingLive } from '../tracing/TracingLive';
import { CardBack } from './CardBack';
import type { CardProps } from './cardProps';
import { RATING_NAMES, RatingBar } from './RatingBar';
import './cards.css';

type LiveResult = { mistakes: number; hintUsed: boolean };
type Shot = { drawing: string; strokeCount: number };
/** Comment la carte s'est terminée : tracé fini, modèle demandé, ou kanji sans données (réponse de tête). */
type End = 'traced' | 'gave-up' | 'no-data';

const errors = (n: number) => `${n} erreur${n > 1 ? 's' : ''}`;

/** Hauteur des commandes sous la zone (état, indice, boutons, « Je ne sais pas »), marge du bas comprise. */
const CONTROLS_HEIGHT = 170;
const MAX_ZONE = 340;
const MIN_ZONE = 220;

/** Côté de la zone : la plus grande qui laisse ses commandes sur l'écran, sans dépasser 340 px ni 88 % de la largeur. */
function zoneSizeFor(top: number): number {
  const available = window.innerHeight - top - CONTROLS_HEIGHT;
  return Math.round(Math.max(MIN_ZONE, Math.min(MAX_ZONE, window.innerWidth * 0.88, available)));
}

interface Props {
  card: CardProps;
  plan: TracePlan;
  /** Énoncé : sens et lectures, ou kana du mot. */
  prompt: ReactNode;
  /** Ligne sous l'énoncé (sens d'un mot qui a un homophone). */
  hint?: ReactNode;
  /** Mot : les kanji à tracer prennent leur place parmi les kana, avec l'indicateur « 1/2 ». */
  showWord?: boolean;
}

/**
 * Tracé d'un kanji ou des kanji d'un mot, l'un après l'autre, selon les réglages (correction en
 * direct ou tracé libre puis comparaison). Rien n'est enregistré avant l'appui sur une note.
 * « Je ne sais pas » reste toujours possible : il montre le modèle et propose « À revoir ».
 */
export function TraceExercise({ card, plan, prompt, hint, showWord = false }: Props) {
  const { content, elementId, pool, labels, saving = false, onRate } = card;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<LiveResult[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [end, setEnd] = useState<End | null>(null);
  const [mode, setMode] = useState<Settings['compareMode']>('side');
  const headRef = useRef<HTMLDivElement>(null);
  const [zoneSize, setZoneSize] = useState<number | null>(null);

  // La zone est dimensionnée une fois, d'après la place laissée par l'énoncé, avant de créer le tracé.
  useLayoutEffect(() => {
    const head = headRef.current;
    if (head && zoneSize === null) setZoneSize(zoneSizeFor(head.getBoundingClientRect().bottom + window.scrollY));
  }, [zoneSize]);

  // Réglages lus à l'ouverture de la carte, figés pour elle.
  useEffect(() => {
    let alive = true;
    repo
      .getSettings()
      .catch(() => DEFAULT_SETTINGS)
      .then((s) => {
        if (!alive) return;
        setSettings(s);
        setMode(s.compareMode);
      });
    return () => {
      alive = false;
    };
  }, []);

  const { steps } = plan;
  const traceable = plan.missing.length === 0;
  const finished = end !== null;
  const live = settings?.tracingMode !== 'free';

  const next = () => {
    if (index + 1 >= steps.length) setEnd('traced');
    else setIndex(index + 1);
  };
  const onLiveDone = (r: LiveResult) => {
    setResults((prev) => [...prev.slice(0, index), r]);
    next();
  };
  const onValidated = (drawing: string, strokeCount: number) => {
    setShots((prev) => [...prev.slice(0, index), { drawing, strokeCount }]);
    next();
  };

  if (!finished) {
    return (
      <div className="card trace-card" style={zoneSize ? ({ '--zone-size': `${zoneSize}px` } as CSSProperties) : undefined}>
        <div
          ref={headRef}
          className={`card-front trace-front${showWord && steps.length > 1 ? ' trace-front-progress' : ''}`}
          data-testid="recto"
        >
          {showWord ? (
            <span className="trace-line">
              {prompt}
              <span className="trace-arrow" aria-hidden="true">
                →
              </span>
              <WordSlots parts={plan.parts} index={index} />
            </span>
          ) : (
            prompt
          )}
          {hint}
          {showWord && steps.length > 1 && (
            <span className="trace-progress" data-testid="progression-mot">
              Kanji {index + 1}/{steps.length}
            </span>
          )}
        </div>
        {!traceable && (
          <>
            <p className="trace-missing" role="status">
              Pas de données de tracé pour <span lang="ja">{plan.missing.join('、')}</span> : réponds de tête.
            </p>
            <button type="button" className="btn btn-primary card-show" onClick={() => setEnd('no-data')}>
              Montrer
            </button>
          </>
        )}
        {traceable && settings && zoneSize !== null && (
          <>
            {live ? (
              <TracingLive
                key={index}
                char={steps[index]}
                data={content.strokes.get(steps[index])!}
                leniency={settings.leniency}
                showOutline={settings.showOutline}
                onDone={onLiveDone}
              />
            ) : (
              <TracingFree key={index} onValidated={onValidated} />
            )}
            <button type="button" className="btn trace-giveup" onClick={() => setEnd('gave-up')}>
              Je ne sais pas
            </button>
          </>
        )}
      </div>
    );
  }

  let summary = '';
  let suggested: Rating | undefined;
  if (end === 'gave-up') {
    suggested = 'again';
    summary = `Modèle montré · note proposée : ${RATING_NAMES[suggested]}`;
  } else if (end === 'traced' && live) {
    suggested = suggestRatingForAll(results);
    const mistakes = results.reduce((sum, r) => sum + r.mistakes, 0);
    const hint = results.some((r) => r.hintUsed) ? ' · indice utilisé' : '';
    summary = `Terminé : ${errors(mistakes)}${hint} · note proposée : ${RATING_NAMES[suggested]}`;
  } else if (end === 'traced') {
    summary = 'Compare avec le modèle, puis note-toi.';
  }
  const models = traceable ? steps.map((char) => ({ char, data: content.strokes.get(char)! })) : [];

  return (
    <div className="card trace-card">
      {summary && (
        <p className="trace-result" data-testid="resultat" role="status">
          {summary}
        </p>
      )}
      {end === 'gave-up' && <TracingCompare items={models} mode="side" />}
      {end === 'traced' && !live && (
        <>
          <TracingCompare items={models.map((m, i) => ({ ...m, ...shots[i] }))} mode={mode} />
          <div className="tracing-row" role="group" aria-label="Comparaison">
            <button type="button" aria-pressed={mode === 'side'} onClick={() => setMode('side')}>
              Côte à côte
            </button>
            <button type="button" aria-pressed={mode === 'over'} onClick={() => setMode('over')}>
              Superposé
            </button>
          </div>
        </>
      )}
      <RatingBar labels={labels} suggested={suggested} busy={saving} onRate={onRate} />
      <CardBack element={elementId} content={content} pool={pool} />
    </div>
  );
}

/** Le mot tel qu'écrit : kana donnés, une case par kanji (remplie une fois tracé, la case courante marquée). */
function WordSlots({ parts, index }: { parts: TracePart[]; index: number }) {
  return (
    <span className="trace-word" data-testid="mot-a-tracer" lang="ja">
      {parts.map((p, i) =>
        p.kind === 'kana' ? (
          <span key={i} className="trace-kana">
            {p.text}
          </span>
        ) : (
          <span
            key={i}
            data-testid="case-kanji"
            className={`trace-slot${p.step === index ? ' trace-slot-current' : ''}`}
            aria-label={p.step < index ? p.char : p.step === index ? 'kanji à tracer' : 'kanji suivant'}
          >
            {p.step < index ? p.char : ''}
          </span>
        ),
      )}
    </span>
  );
}
