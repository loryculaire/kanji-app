import { useRef, useState } from 'react';
import { saveSettings } from '../../storage/repo';
import type { Settings as SettingsValues } from '../../storage/db';
import type { AppData } from '../useAppData';
import { InstallHelp } from './InstallHelp';

const fr = (n: number) => String(n).replace('.', ',');

/** Entier de 0 à 200, sinon null (mêmes bornes que le stockage). */
function parseNewPerDay(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= 0 && n <= 200 ? n : null;
}

/** Nombre > 0 et ≤ 3, virgule ou point, sinon null. */
function parseLeniency(text: string): number | null {
  if (!/^\d+([.,]\d+)?$/.test(text.trim())) return null;
  const n = Number(text.trim().replace(',', '.'));
  return n > 0 && n <= 3 ? n : null;
}

export function Settings({ data }: { data: AppData }) {
  const [values, setValues] = useState<SettingsValues>(data.settings);
  const latest = useRef(values);
  const [perDay, setPerDay] = useState(String(data.settings.newPerDay));
  const [leniency, setLeniency] = useState(fr(data.settings.leniency));
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const perDayOk = parseNewPerDay(perDay) !== null;
  const leniencyOk = parseLeniency(leniency) !== null;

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
            aria-invalid={!perDayOk}
            onChange={(e) => {
              setPerDay(e.target.value);
              const n = parseNewPerDay(e.target.value);
              if (n !== null) void save({ newPerDay: n });
            }}
          />
        </label>
        {!perDayOk && (
          <p role="alert" className="error">
            Entre un nombre entier entre 0 et 200.
          </p>
        )}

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
            aria-invalid={!leniencyOk}
            onChange={(e) => {
              setLeniency(e.target.value);
              const n = parseLeniency(e.target.value);
              if (n !== null) void save({ leniency: n });
            }}
          />
        </label>
        {!leniencyOk && (
          <p role="alert" className="error">
            Entre un nombre supérieur à 0 et au plus 3 (par exemple 1,3).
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
        {saved && !failed && (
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
