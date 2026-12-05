// Page d'essai du tracé (route #lab), reprise du prototype. Elle disparaît à la Tâche 13.
import { useState } from 'react';
import nichi from 'hanzi-writer-data-jp/日.json';
import hon from 'hanzi-writer-data-jp/本.json';
import shoku from 'hanzi-writer-data-jp/食.json';
import ei from 'hanzi-writer-data-jp/映.json';
import ga from 'hanzi-writer-data-jp/画.json';
import go from 'hanzi-writer-data-jp/語.json';
import type { Rating, StrokeData } from '../../domain/types';
import { suggestRating } from '../../domain/tracingGrade';
import { TracingLive } from '../tracing/TracingLive';
import { TracingFree } from '../tracing/TracingFree';
import { TracingCompare } from '../tracing/TracingCompare';
import './tracingLab.css';

const DATA: Record<string, StrokeData> = { 日: nichi, 本: hon, 食: shoku, 映: ei, 画: ga, 語: go };

const ITEMS = [
  { chars: ['日'], main: 'jour, soleil', sub: 'ニチ · ひ' },
  { chars: ['本'], main: 'livre, origine', sub: 'ホン · もと' },
  { chars: ['食'], main: 'manger', sub: 'ショク · た.べる' },
  { chars: ['映', '画'], main: 'えいが', sub: 'mot de 2 kanji, l’un après l’autre' },
  { chars: ['語'], main: 'langue, mot', sub: 'ゴ · かた.る' },
  { chars: ['日', '本', '語'], main: 'にほんご', sub: 'mot de 3 kanji' },
];

const RATINGS: { value: Rating; label: string }[] = [
  { value: 'again', label: 'À revoir' },
  { value: 'hard', label: 'Difficile' },
  { value: 'good', label: 'Correct' },
  { value: 'easy', label: 'Facile' },
];
const labelOf = (r: Rating) => RATINGS.find((x) => x.value === r)!.label;

type Variant = 'live' | 'free';
type Shot = { drawing: string; strokeCount: number };

export function TracingLab() {
  const [variant, setVariant] = useState<Variant>('live');
  const [item, setItem] = useState(0);
  const [ch, setCh] = useState(0);
  const [run, setRun] = useState(0);
  const [results, setResults] = useState<{ mistakes: number; hintUsed: boolean }[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [mode, setMode] = useState<'side' | 'over'>('side');
  const [leniency, setLeniency] = useState(1.3);
  const [showOutline, setShowOutline] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  const it = ITEMS[item];
  const finished = ch >= it.chars.length;

  const start = (v: Variant, i: number) => {
    setVariant(v);
    setItem(i);
    setCh(0);
    setResults([]);
    setShots([]);
    setRun((r) => r + 1);
  };

  // Kanji affiché : le dernier reste visible (et peut être recommencé) une fois le mot fini.
  const shown = Math.min(ch, it.chars.length - 1);

  const onLiveDone = (r: { mistakes: number; hintUsed: boolean }) => {
    setResults((prev) => {
      const next = [...prev];
      next[shown] = r;
      return next;
    });
    setCh(shown + 1);
  };

  const onValidated = (drawing: string, strokeCount: number) => {
    setShots((prev) => {
      const next = [...prev];
      next[ch] = { drawing, strokeCount };
      return next;
    });
    setCh((c) => c + 1);
  };

  const mistakes = results.reduce((a, r) => a + (r?.mistakes ?? 0), 0);
  const hintUsed = results.some((r) => r?.hintUsed);
  const proposed = suggestRating(mistakes, hintUsed);

  const rate = (r: Rating) => {
    const detail = variant === 'live' ? ` (erreurs : ${results.map((x) => x.mistakes).join('+')})` : '';
    setLog((l) => [`${variant === 'live' ? 'Direct' : 'Libre'} · ${it.chars.join('')} → ${labelOf(r)}${detail}`, ...l]);
    start(variant, (item + 1) % ITEMS.length);
  };

  return (
    <main className="lab">
      <h1>Labo de tracé</h1>

      <div className="tracing-row" role="group" aria-label="Variante">
        <button type="button" aria-pressed={variant === 'live'} onClick={() => start('live', item)}>
          Correction en direct
        </button>
        <button type="button" aria-pressed={variant === 'free'} onClick={() => start('free', item)}>
          Tracé libre
        </button>
      </div>

      <div className="lab-items" role="group" aria-label="Kanji ou mot">
        {ITEMS.map((x, i) => (
          <button key={x.chars.join('')} type="button" aria-pressed={i === item} onClick={() => start(variant, i)}>
            {x.chars.join('')}
          </button>
        ))}
      </div>

      <div className="lab-prompt">
        <div className="lab-main">{it.main}</div>
        <div className="lab-sub">{it.sub}</div>
      </div>

      {it.chars.length > 1 && (
        <div className="lab-steps">
          <span>
            Kanji {Math.min(ch + 1, it.chars.length)} / {it.chars.length}
          </span>
          {it.chars.map((c, i) => (
            <span key={i} className={i < ch ? 'ok' : i === ch ? 'cur' : ''}>
              {i < ch ? c : i + 1}
            </span>
          ))}
        </div>
      )}

      {variant === 'live' && (
        <TracingLive
          key={`${run}-${shown}`}
          char={it.chars[shown]}
          data={DATA[it.chars[shown]]}
          leniency={leniency}
          showOutline={showOutline}
          onDone={onLiveDone}
        />
      )}

      {variant === 'free' && !finished && <TracingFree key={`${run}-${ch}`} onValidated={onValidated} />}

      {variant === 'free' && finished && (
        <>
          <TracingCompare
            items={it.chars.map((c, i) => ({ char: c, data: DATA[c], ...shots[i] }))}
            mode={mode}
          />
          <div className="tracing-row">
            <button type="button" aria-pressed={mode === 'side'} onClick={() => setMode('side')}>
              Côte à côte
            </button>
            <button type="button" aria-pressed={mode === 'over'} onClick={() => setMode('over')}>
              Superposé
            </button>
          </div>
        </>
      )}

      {finished && (
        <section className="lab-rating">
          <p data-testid="resultat">
            {variant === 'live'
              ? `Terminé : ${mistakes} erreur${mistakes > 1 ? 's' : ''}, indice ${hintUsed ? 'utilisé' : 'non utilisé'}, note proposée : ${labelOf(proposed)}`
              : 'Compare, puis note-toi.'}
          </p>
          <div className="lab-rate">
            {RATINGS.map((r) => (
              <button
                key={r.value}
                type="button"
                className={`r-${r.value}${variant === 'live' && r.value === proposed ? ' proposed' : ''}`}
                onClick={() => rate(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {variant === 'live' && (
        <section className="lab-options">
          <label>
            Tolérance
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={leniency}
              onChange={(e) => setLeniency(Number(e.target.value))}
            />
            <span>{leniency.toFixed(1).replace('.', ',')}</span>
          </label>
          <label>
            Contour gris du kanji visible
            <input type="checkbox" checked={showOutline} onChange={(e) => setShowOutline(e.target.checked)} />
          </label>
        </section>
      )}

      {log.length > 0 && <pre className="lab-log">{log.join('\n')}</pre>}
    </main>
  );
}
