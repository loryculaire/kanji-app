import { useRef, useState } from 'react';
import { parseLeniency, parseNewPerDay } from '../../domain/settingsInput';
import { saveSettings } from '../../storage/repo';
import type { Settings as SettingsValues } from '../../storage/db';
import type { AppData } from '../useAppData';
import { InfoTip } from '../InfoTip';
import {
  KANJI_FONTS,
  STROKE_STYLES,
  readKanjiFont,
  readStrokeStyle,
  saveKanjiFont,
  saveStrokeStyle,
  type KanjiFont,
  type StrokeStyle,
} from '../kanjiFont';
import { readTheme, saveTheme, type ThemeChoice } from '../theme';
import { FontPreview } from '../tracing/FontPreview';
import { InstallHelp } from './InstallHelp';

/** Kanji de l'aperçu : peu de traits, il remplit la case, et chaque police le découpe bien en traits (vérifié sur les six). */
const PREVIEW_KANJI = '花';

const fr = (n: number) => String(n).replace('.', ',');

export function Settings({ data }: { data: AppData }) {
  const [values, setValues] = useState<SettingsValues>(data.settings);
  const latest = useRef(values);
  const [perDay, setPerDay] = useState(String(data.settings.newPerDay));
  const [leniency, setLeniency] = useState(fr(data.settings.leniency));
  const [theme, setTheme] = useState<ThemeChoice>(readTheme);
  const [kanjiFont, setKanjiFont] = useState<KanjiFont>(readKanjiFont);
  const [strokeStyle, setStrokeStyle] = useState<StrokeStyle>(readStrokeStyle);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [perDayError, setPerDayError] = useState(false);
  const [leniencyError, setLeniencyError] = useState(false);

  const previewStrokes = data.content.strokes.get(PREVIEW_KANJI);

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
        <div className="with-tip">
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
          <InfoTip about="le quota quotidien">
            Nombre maximal de cartes jamais vues que l’app te propose chaque jour. Chaque nouvelle carte crée des
            révisions les jours suivants : monte doucement. 0 : uniquement des révisions.
          </InfoTip>
        </div>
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

        <div className="set-fonts">
          {previewStrokes && (
            <FontPreview
              char={PREVIEW_KANJI}
              data={previewStrokes}
              leniency={values.leniency}
              kanjiFont={kanjiFont}
              strokeStyle={strokeStyle}
            />
          )}
          <div className="with-tip">
            <fieldset className="set-group">
              <legend>Police des kanji</legend>
              {KANJI_FONTS.map((f) => (
                <label key={f.id} className="set-choice font-choice">
                  <input
                    type="radio"
                    name="kanjiFont"
                    checked={kanjiFont === f.id}
                    onChange={() => {
                      setKanjiFont(f.id);
                      saveKanjiFont(f.id);
                    }}
                  />
                  <span className="font-name">{f.label}</span>
                  <span className={`font-sample kfont-${f.id}`} lang="ja" aria-hidden="true">
                    漢字さ
                  </span>
                </label>
              ))}
            </fieldset>
            <InfoTip about="le style d’écriture des kanji">
              Change l’écriture des kanji et des mots dans la liste des sélections, sur les cartes et dans les exercices de
              tracé. Le style « manuel scolaire » est le plus proche de ce qu’on écrit à la main.
            </InfoTip>
          </div>

          <div className="with-tip">
            <fieldset className="set-group">
              <legend>Style des kanji à tracer</legend>
              {STROKE_STYLES.map((f) => (
                <label key={f.id} className="set-choice">
                  <input
                    type="radio"
                    name="strokeStyle"
                    checked={strokeStyle === f.id}
                    onChange={() => {
                      setStrokeStyle(f.id);
                      saveStrokeStyle(f.id);
                    }}
                  />
                  {f.label}
                </label>
              ))}
            </fieldset>
            <InfoTip about="le dessin du modèle à tracer">
              Dessin du modèle dans les exercices d’écriture. <b>Comme la police des kanji</b> : chaque trait a la forme de
              la police choisie juste au-dessus. Les autres styles ne suivent pas la police. <b>Pinceau</b> : traits pleins et déliés, comme en
              calligraphie. <b>Stylo</b> : trait fin d’épaisseur constante, comme au stylo sur un cahier.{' '}
              <b>Feutre</b> : trait épais et régulier aux bouts ronds, un peu affiné sur les kanji très chargés. L’ordre
              des traits et la correction sont les mêmes.
            </InfoTip>
          </div>
        </div>

        <div className="with-tip">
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
          <InfoTip about="les deux façons de tracer">
            <b>Correction en direct</b> : chaque trait est validé ou refusé pendant que tu écris.{' '}
            <b>Tracé libre puis modèle</b> : tu écris tout le kanji sans aide, puis tu compares toi-même avec le modèle.
          </InfoTip>
        </div>

        <div className="with-tip">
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
          <InfoTip about="la marge d’erreur des traits">
            Sévérité de la correction en direct. Plus le nombre est grand, plus un trait approximatif est accepté. 1 est
            strict, 1,3 convient au doigt sur un téléphone, 3 accepte presque tout.
          </InfoTip>
        </div>
        {leniencyError && (
          <p role="alert" className="error">
            Valeur refusée : entre un nombre supérieur à 0 et au plus 3 (par exemple 1,3). L’ancienne valeur est
            rétablie.
          </p>
        )}

        <div className="with-tip tip-in">
          <label className="set-choice">
            <input
              type="checkbox"
              checked={values.showOutline}
              onChange={(e) => void save({ showOutline: e.target.checked })}
            />
            Contour gris visible
          </label>
          <InfoTip about="le modèle en gris">
            Affiche le kanji en gris clair sous ton tracé, pour le repasser. Décoché, tu traces de mémoire.
          </InfoTip>
        </div>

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
