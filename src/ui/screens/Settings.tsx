import { useRef, useState } from 'react';
import { parseLeniency, parseNewPerDay } from '../../domain/settingsInput';
import { saveSettings } from '../../storage/repo';
import type { Settings as SettingsValues } from '../../storage/db';
import type { AppData } from '../useAppData';
import { readTheme, saveTheme, type ThemeChoice } from '../theme';
import { InstallHelp } from './InstallHelp';

const fr = (n: number) => String(n).replace('.', ',');

export function Settings({ data }: { data: AppData }) {
  const [values, setValues] = useState<SettingsValues>(data.settings);
  const latest = useRef(values);
  const [perDay, setPerDay] = useState(String(data.settings.newPerDay));
  const [leniency, setLeniency] = useState(fr(data.settings.leniency));
  const [theme, setTheme] = useState<ThemeChoice>(readTheme);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [perDayError, setPerDayError] = useState(false);
  const [leniencyError, setLeniencyError] = useState(false);

  const save = async (patch: Partial<SettingsValues>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setValues(next);
    try {
      await saveSettings(next);
      await data.reload();
      setFailed(false);
      setSaved(true);
    } catch {
      setSaved(false);
      setFailed(true);
    }
  };

  return (
    <main className="screen">
      <h1>Réglages</h1>
      <section className="sec set-fields">
        <label className="field">
          Nouvelles cartes par jour
          <input
            type="text"
            inputMode="numeric"
            value={perDay}
            aria-invalid={perDayError}
            onFocus={() => setPerDayError(false)}
            onChange={(e) => setPerDay(e.target.value)}
            onBlur={() => {
              const n = parseNewPerDay(perDay);
              if (n === null) {
                setPerDayError(true);
                setPerDay(String(latest.current.newPerDay));
              } else {
                setPerDay(String(n));
                if (n !== latest.current.newPerDay) void save({ newPerDay: n });
              }
            }}
          />
        </label>
        {perDayError && (
          <p role="alert" className="error">
            Valeur refusée : entre un nombre entier entre 0 et 200. L’ancienne valeur est rétablie.
          </p>
        )}

        <fieldset className="set-group">
          <legend>Apparence</legend>
          {(
            [
              ['auto', 'Automatique (comme le téléphone)'],
              ['light', 'Clair'],
              ['dark', 'Sombre'],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="set-choice">
              <input
                type="radio"
                name="theme"
                checked={theme === v}
                onChange={() => {
                  setTheme(v);
                  saveTheme(v);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className="set-group">
          <legend>Variante de tracé</legend>
          {(
            [
              ['live', 'Correction en direct'],
              ['free', 'Tracé libre puis modèle'],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="set-choice">
              <input
                type="radio"
                name="tracingMode"
                checked={values.tracingMode === v}
                onChange={() => void save({ tracingMode: v })}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <label className="field">
          Tolérance du tracé
          <input
            type="text"
            inputMode="decimal"
            value={leniency}
            aria-invalid={leniencyError}
            onFocus={() => setLeniencyError(false)}
            onChange={(e) => setLeniency(e.target.value)}
            onBlur={() => {
              const n = parseLeniency(leniency);
              if (n === null) {
                setLeniencyError(true);
                setLeniency(fr(latest.current.leniency));
              } else {
                setLeniency(fr(n));
                if (n !== latest.current.leniency) void save({ leniency: n });
              }
            }}
          />
        </label>
        {leniencyError && (
          <p role="alert" className="error">
            Valeur refusée : entre un nombre supérieur à 0 et au plus 3 (par exemple 1,3). L’ancienne valeur est rétablie.
          </p>
        )}

        <label className="set-choice">
          <input
            type="checkbox"
            checked={values.showOutline}
            onChange={(e) => void save({ showOutline: e.target.checked })}
          />
          Contour gris visible
        </label>

        <fieldset className="set-group">
          <legend>Comparaison après tracé libre</legend>
          {(
            [
              ['side', 'Côte à côte'],
              ['over', 'Superposé'],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="set-choice">
              <input
                type="radio"
                name="compareMode"
                checked={values.compareMode === v}
                onChange={() => void save({ compareMode: v })}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {saved && !failed && !perDayError && !leniencyError && (
          <p role="status" className="status">
            Réglages enregistrés.
          </p>
        )}
        {failed && (
          <p role="alert" className="error">
            Les réglages n’ont pas pu être enregistrés. Vérifie que le stockage du navigateur est autorisé.
          </p>
        )}
      </section>

      <InstallHelp />

      <p className="home-links">
        <a href="#a-propos">À propos</a> · <a href="#sauvegarde">Sauvegarde</a>
      </p>
      <a className="btn" href="#">
        Retour
      </a>
    </main>
  );
}
