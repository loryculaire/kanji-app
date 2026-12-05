import { useMemo, useRef, useState } from 'react';
import { exposureOf, kanjiStatus, type KanjiStatus } from '../../domain/progress';
import { BOOKS } from '../../content/books';
import { InfoTip } from '../InfoTip';
import { go } from '../router';
import type { AppData } from '../useAppData';
import { useDragSelect } from '../useDragSelect';

const STATUS_LABEL: Record<KanjiStatus, string> = {
  'jamais-vu': 'jamais vu',
  'en-apprentissage': 'apprentissage',
  acquis: 'acquis',
};

export function SelectionEditor({ data, id }: { data: AppData; id: string | null }) {
  const existing = id ? data.selections.find((s) => s.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [checked, setChecked] = useState<Set<string>>(() => new Set(existing?.kanji ?? []));
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // Un identifiant par ouverture de l'éditeur : un double appui réécrit la même sélection.
  const [newId] = useState(() => crypto.randomUUID());
  // Onglet affiché : « jlpt » ou l'identifiant d'un livre.
  const [tab, setTab] = useState('jlpt');
  const gridsRef = useRef<HTMLDivElement>(null);
  const checkedRef = useRef(checked);
  checkedRef.current = checked;
  useDragSelect(
    gridsRef,
    (k) => checkedRef.current.has(k),
    (k, on) =>
      setChecked((prev) => {
        if (prev.has(k) === on) return prev;
        const next = new Set(prev);
        if (on) next.add(k);
        else next.delete(k);
        return next;
      }),
  );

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
  const book = BOOKS.find((b) => b.id === tab);
  const groups = book
    ? book.lessons.map((l) => ({
        key: l.label,
        label: l.label,
        topic: l.topic,
        kanji: l.kanji.filter((k) => info.has(k)),
      }))
    : byLevel.map((l) => ({ key: `N${l.level}`, label: `N${l.level}`, topic: '', kanji: l.kanji }));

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

  const run = async (action: () => Promise<void>, failure: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      go('');
    } catch {
      setError(failure);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Donne un nom à la sélection.');
      return;
    }
    if (checked.size === 0) return;
    // On garde l'ordre du contenu, pas celui des clics.
    const ordered = byLevel.flatMap((l) => l.kanji).filter((k) => checked.has(k));
    await run(
      () => data.saveSelection({ id: existing?.id ?? newId, name: trimmed, kanji: ordered }),
      'La sélection n’a pas pu être enregistrée. Réessaie.',
    );
  };

  const remove = async () => {
    if (existing) await run(() => data.deleteSelection(existing.id), 'La sélection n’a pas pu être supprimée. Réessaie.');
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
      <p className="legend">
        <span className="st st-jamais-vu">jamais vu</span>
        <span className="st st-en-apprentissage">apprentissage</span>
        <span className="st st-acquis">acquis</span>
        <span>×N : exposition (réponses données)</span>
        <InfoTip about="les couleurs des cases">
          <b>jamais vu</b> : aucune réponse encore. <b>apprentissage</b> : déjà vu, pas encore solide.{' '}
          <b>acquis</b> : revu avec succès, prochain passage dans trois semaines ou plus. « ×N » compte tes
          réponses sur ce kanji et ses mots.
        </InfoTip>
      </p>
      <div className="tabs" role="tablist" aria-label="Listes de kanji">
        {[{ id: 'jlpt', name: 'Niveaux JLPT' }, ...BOOKS].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>
      {book && (
        <p className="count">
          Kanji du manuel « <span lang="ja">{book.title}</span> », leçon par leçon.
        </p>
      )}
      <p className="count">Glisse le doigt sur les cases pour en cocher plusieurs d’un coup.</p>
      <div ref={gridsRef}>
        {groups.map((g) => (
          <KanjiGroup
            key={g.key}
            label={g.label}
            topic={g.topic}
            kanji={g.kanji}
            checked={checked}
            info={info}
            onToggle={toggle}
            onAll={(on) => setLevel(g.kanji, on)}
          />
        ))}
      </div>
      <p className="count">{checked.size} kanji cochés</p>
      {checked.size === 0 && <p className="count">Coche au moins un kanji pour enregistrer.</p>}
      <div className="actions">
        <button className="btn btn-primary" onClick={save} disabled={busy || checked.size === 0}>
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
            <button className="btn btn-danger" onClick={remove} disabled={busy}>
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

function KanjiGroup(props: {
  label: string;
  topic: string;
  kanji: string[];
  checked: Set<string>;
  info: Map<string, { status: KanjiStatus; exposure: number }>;
  onToggle: (k: string) => void;
  onAll: (on: boolean) => void;
}) {
  const { label, topic, kanji, checked, info } = props;
  return (
    <fieldset className="level" aria-label={label}>
      <legend>
        {label}
        {topic && (
          <span className="topic" lang="ja">
            {' '}
            {topic}
          </span>
        )}
      </legend>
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
            <label key={k} data-k={k} className={`kcell st-${i.status}${checked.has(k) ? ' on' : ''}`}>
              <input
                type="checkbox"
                aria-label={k}
                aria-describedby={`d-${k}`}
                checked={checked.has(k)}
                onChange={() => props.onToggle(k)}
              />
              <span className="kchar" lang="ja">
                {k}
              </span>
              <span id={`d-${k}`} className="kdesc">
                <span className="kstate">{STATUS_LABEL[i.status]}</span>
                <span className="kexp" aria-label={`exposition ${i.exposure}`}>
                  {i.exposure}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
