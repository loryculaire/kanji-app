import { useEffect, useMemo } from 'react';
import { scopeCards, toutKanji } from '../../domain/eligibility';
import { buildCalendarQueue } from '../../domain/queue';
import type { AppData } from '../useAppData';

function counts(kanji: ReadonlySet<string>, data: AppData, now: Date) {
  const { due, fresh } = buildCalendarQueue({
    scope: scopeCards(kanji, data.content, 'all'),
    states: data.states,
    now,
    newPerDay: data.settings.newPerDay,
    introducedToday: data.introducedToday,
    content: data.content,
  });
  return `${due.length} dues · ${fresh.length} nouv.`;
}

export function Home({ data }: { data: AppData }) {
  // Les compteurs dépendent de l'heure et du stockage : on relit à l'arrivée et au retour au premier plan.
  const reload = data.reload;
  useEffect(() => {
    void reload();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  const rows = useMemo(() => {
    const now = new Date();
    return [
      { id: 'tout', name: 'Tout', label: counts(toutKanji(data.selections), data, now), editable: false },
      ...data.selections.map((s) => ({
        id: s.id,
        name: s.name,
        label: counts(new Set(s.kanji), data, now),
        editable: true,
      })),
    ];
  }, [data]);

  return (
    <main className="screen">
      <h1>Mes sélections</h1>
      <ul className="sel-list">
        {rows.map((r) => (
          <li key={r.id} className="sel-row" data-testid={`ligne-${r.id}`}>
            <a className="sel-launch" href={`#lancer-${r.id}`}>
              <span className="sel-name">{r.name}</span>
              <span className="sel-count">{r.label}</span>
            </a>
            {r.editable && (
              <a className="sel-edit" href={`#selection-${r.id}`} aria-label={`Modifier ${r.name}`}>
                Modifier
              </a>
            )}
          </li>
        ))}
      </ul>
      <a className="btn btn-primary" href="#selection-nouvelle">
        Nouvelle sélection
      </a>
      <p className="home-links">
        <a href="#reglages">Réglages</a> · <a href="#sauvegarde">Sauvegarde</a>
      </p>
    </main>
  );
}
