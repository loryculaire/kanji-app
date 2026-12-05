import { useMemo, useState } from 'react';
import { exposureOf, kanjiStatus, type KanjiStatus } from '../../domain/progress';
import type { Level } from '../../domain/types';
import { go } from '../router';
import type { AppData } from '../useAppData';
import './screens.css';

const STATUS_LABEL: Record<KanjiStatus, string> = {
  'jamais-vu': 'jamais vu',
  'en-apprentissage': 'en apprentissage',
  acquis: 'acquis',
};

export function SelectionEditor({ data, id }: { data: AppData; id: string | null }) {
  const existing = id ? data.selections.find((s) => s.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [checked, setChecked] = useState<Set<string>>(() => new Set(existing?.kanji ?? []));
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  const byLevel = useMemo(
    () =>
      data.content.levels.map((level) => ({
        level,
        kanji: [...data.content.kanji.values()].filter((k) => k.level === level).map((k) => k.id),
      })),
    [data],
  );
  const info = useMemo(() => {
    const m = new Map<string, { status: KanjiStatus; exposure: number }>();
    for (const { kanji } of byLevel)
      for (const k of kanji)
        m.set(k, { status: kanjiStatus(k, data.states), exposure: exposureOf(k, data.states) });
    return m;
  }, [byLevel, data.states]);

  if (id && !existing) {
    return (
      <main className="screen">
        <h1>Sélection introuvable</h1>
        <a className="btn" href="#">
          Retour
        </a>
      </main>
    );
  }

  const toggle = (k: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (!next.delete(k)) next.add(k);
      return next;
    });
  const setLevel = (kanji: string[], on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      for (const k of kanji) on ? next.add(k) : next.delete(k);
      return next;
    });

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Donne un nom à la sélection.');
      return;
    }
    // On garde l'ordre du contenu, pas celui des clics.
    const ordered = byLevel.flatMap((l) => l.kanji).filter((k) => checked.has(k));
    await data.saveSelection({ id: existing?.id ?? crypto.randomUUID(), name: trimmed, kanji: ordered });
    go('');
  };

  const remove = async () => {
    if (existing) await data.deleteSelection(existing.id);
    go('');
  };

  return (
    <main className="screen">
      <h1>{existing ? 'Modifier la sélection' : 'Nouvelle sélection'}</h1>
      <label className="field">
        Nom
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="legend" aria-hidden="true">
        <span className="st st-jamais-vu">jamais vu</span>
        <span className="st st-en-apprentissage">en apprentissage</span>
        <span className="st st-acquis">acquis</span>
        <span>Le chiffre est l'exposition.</span>
      </p>
      {byLevel.map(({ level, kanji }) => (
        <LevelGroup
          key={level}
          level={level}
          kanji={kanji}
          checked={checked}
          info={info}
          onToggle={toggle}
          onAll={(on) => setLevel(kanji, on)}
        />
      ))}
      <p className="count">{checked.size} kanji cochés</p>
      <div className="actions">
        <button className="btn btn-primary" onClick={save}>
          Enregistrer
        </button>
        <a className="btn" href="#">
          Annuler
        </a>
      </div>
      {existing &&
        (confirming ? (
          <div className="confirm" role="alertdialog" aria-label="Confirmation de suppression">
            <p>Supprimer « {existing.name} » ? L'historique des kanji est conservé.</p>
            <button className="btn btn-danger" onClick={remove}>
              Confirmer la suppression
            </button>
            <button className="btn" onClick={() => setConfirming(false)}>
              Garder
            </button>
          </div>
        ) : (
          <button className="btn btn-danger" onClick={() => setConfirming(true)}>
            Supprimer
          </button>
        ))}
    </main>
  );
}

function LevelGroup(props: {
  level: Level;
  kanji: string[];
  checked: Set<string>;
  info: Map<string, { status: KanjiStatus; exposure: number }>;
  onToggle: (k: string) => void;
  onAll: (on: boolean) => void;
}) {
  const { level, kanji, checked, info } = props;
  return (
    <fieldset className="level" aria-label={`N${level}`}>
      <legend>N{level}</legend>
      <div className="level-actions">
        <button className="btn btn-small" onClick={() => props.onAll(true)}>
          Tout cocher
        </button>
        <button className="btn btn-small" onClick={() => props.onAll(false)}>
          Tout décocher
        </button>
      </div>
      <div className="kgrid">
        {kanji.map((k) => {
          const i = info.get(k)!;
          return (
            <label key={k} className={`kcell st-${i.status}${checked.has(k) ? ' on' : ''}`}>
              <input type="checkbox" aria-label={k} checked={checked.has(k)} onChange={() => props.onToggle(k)} />
              <span className="kchar">{k}</span>
              <span className="kstate">{STATUS_LABEL[i.status]}</span>
              <span className="kexp">{i.exposure}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
