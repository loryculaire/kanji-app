import { useEffect, useMemo, useState } from 'react';
import { scopeCards, toutKanji } from '../../domain/eligibility';
import { shouldRemindBackup } from '../../domain/backupReminder';
import { buildCalendarQueue } from '../../domain/queue';
import { lastBackupAt, reviewBounds } from '../../storage/repo';
import type { AppData } from '../useAppData';
import { InfoTip } from '../InfoTip';
import { InstallBox } from './InstallHelp';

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
  // null : pas de rappel ; sinon la date de dernière sauvegarde (null en dedans : jamais sauvegardé).
  const [reminder, setReminder] = useState<{ last: number | null } | null>(null);
  useEffect(() => {
    const refresh = async () => {
      void reload();
      try {
        const [last, bounds] = await Promise.all([lastBackupAt(), reviewBounds()]);
        const remind = shouldRemindBackup({
          lastBackupAt: last,
          firstReviewAt: bounds.first,
          lastReviewAt: bounds.last,
          now: Date.now(),
        });
        setReminder(remind ? { last } : null);
      } catch {
        setReminder(null);
      }
    };
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  const rows = useMemo(() => {
    const now = new Date();
    return [
      {
        id: 'tout',
        name: 'Tout',
        label: counts(toutKanji(data.selections), data, now),
        editable: false,
      },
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
      <h1>
        Mes sélections
        <InfoTip about="l’écran d’accueil">
          Une sélection est ta liste de kanji à réviser. Touche une ligne pour lancer une séance. « Tout » réunit les
          kanji de toutes tes sélections.
          <br />
          <b>dues</b> : cartes déjà vues, à revoir aujourd’hui. <b>nouv.</b> : cartes jamais vues, proposées
          aujourd’hui.
        </InfoTip>
      </h1>
      {data.selections.length === 0 && (
        <section className="welcome" data-testid="bienvenue">
          <h2>Bienvenue</h2>
          <p>Cette app t’aide à retenir les kanji et leurs mots, un peu chaque jour.</p>
          <ol>
            <li>Crée une sélection avec les kanji que tu veux apprendre.</li>
            <li>Touche-la pour lancer une séance et choisis un exercice.</li>
            <li>Note chaque carte : l’app décide quand te la remontrer.</li>
          </ol>
          <p>
            <a href="#aide">Comment ça marche, en détail</a>
          </p>
        </section>
      )}
      {reminder && (
        <p role="status" className="reminder" data-testid="rappel-sauvegarde">
          {reminder.last === null
            ? "Tu n'as pas encore sauvegardé tes données : pense à le faire (écran Sauvegarde)."
            : 'Ta dernière sauvegarde date de plus de 14 jours : pense à sauvegarder tes données (écran Sauvegarde).'}
        </p>
      )}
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
      <InstallBox />
      <p className="home-links">
        <a href="#aide">Aide</a> · <a href="#reglages">Réglages</a> · <a href="#sauvegarde">Sauvegarde</a>
      </p>
    </main>
  );
}
