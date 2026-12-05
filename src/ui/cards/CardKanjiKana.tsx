import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { checkWordReading, hasLatin, kanjiReadingAccepts, toHiragana } from '../../domain/kana';
import { needsMeaningHint } from '../../domain/eligibility';
import * as repo from '../../storage/repo';
import { KeyboardHelp } from '../KeyboardHelp';
import { CardBack } from './CardBack';
import type { CardProps } from './cardProps';
import { RatingBar } from './RatingBar';
import './cards.css';

type Outcome = 'juste' | 'faux';

/** Lectures du kanji autres que celle saisie (formes avec ou sans terminaison comprises). */
function otherReadings(readings: string[], typed: string): string[] {
  const v = toHiragana(typed);
  return readings.filter((r) => {
    const clean = toHiragana(r).replace(/-/g, '');
    const [stem, ending = ''] = clean.split('.');
    return v !== stem && v !== stem + ending;
  });
}

/** Kanji → kana : on voit un kanji ou un mot, on tape sa lecture avec le clavier japonais. */
export function CardKanjiKana(props: CardProps) {
  const { content, elementId, pool, labels, saving = false, onRate } = props;
  const word = content.words.get(elementId);
  const kanji = content.kanji.get(elementId);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const input = useRef<HTMLInputElement>(null);

  // Première carte de l'exercice : l'aide s'ouvre d'elle-même, une seule fois (mémorisé en base).
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        if (await repo.keyboardHelpSeen()) return;
        if (alive) setHelpOpen(true);
        await repo.markKeyboardHelpSeen();
      } catch {
        /* l'aide reste disponible à la demande */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!word && !kanji) return null;
  const front = word ? word.written : elementId;

  const submit = () => {
    if (value.trim() === '' || outcome) return;
    if (hasLatin(value)) {
      setMessage('Ce sont des lettres latines : passe au clavier japonais.');
      setHelpOpen(true);
      return;
    }
    setTyped(value);
    if (word) {
      const verdict = checkWordReading(word, value, pool);
      if (verdict === 'autre-lecture') {
        setMessage(`C’est une autre lecture, on attend celle qui veut dire « ${word.fr.join(', ')} ».`);
        setValue('');
        input.current?.focus();
        return;
      }
      setMessage(null);
      setOutcome(verdict === 'correct' ? 'juste' : 'faux');
      return;
    }
    setMessage(null);
    setOutcome(kanji && kanjiReadingAccepts(kanji, value) ? 'juste' : 'faux');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Pendant une composition IME, Entrée valide le candidat : on ne soumet pas.
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submit();
    }
  };

  if (outcome) {
    const others = kanji && outcome === 'juste' ? otherReadings([...kanji.on, ...kanji.kun], typed) : [];
    return (
      <div className="card">
        <p className={`typed-result typed-${outcome}`} data-testid="resultat" role="status">
          {outcome === 'juste' ? 'Juste' : `Faux : tu as tapé « ${typed} »`}
        </p>
        <CardBack element={elementId} content={content} pool={pool} />
        {others.length > 0 && (
          <p className="typed-others" data-testid="autres-lectures">
            Autres lectures :{' '}
            <span lang="ja">{others.join('、')}</span>
          </p>
        )}
        {outcome === 'juste' ? (
          <RatingBar labels={labels} allowed={['hard', 'good', 'easy']} busy={saving} onRate={onRate} />
        ) : (
          <button
            type="button"
            className="btn btn-primary card-show"
            disabled={saving}
            aria-busy={saving}
            onClick={() => onRate('again')}
          >
            Continuer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="card">
      <p className="card-prompt">Lecture en kana ?</p>
      <div className="card-front" data-testid="recto">
        <span className={word ? 'front-word' : 'front-kanji'} lang="ja">
          {front}
        </span>
        {word && needsMeaningHint(word, pool) && <span className="front-fr">{word.fr.join(', ')}</span>}
      </div>
      {message && (
        <p className="typed-result typed-info" data-testid="resultat" role="status">
          {message}
        </p>
      )}
      {helpOpen && <KeyboardHelp onClose={() => setHelpOpen(false)} />}
      <input
        ref={input}
        className="typed-input"
        type="text"
        lang="ja"
        aria-label="Lecture en kana"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <button type="button" className="btn btn-primary card-show" disabled={value.trim() === ''} onClick={submit}>
        Valider
      </button>
      {!helpOpen && (
        <button type="button" className="btn typed-help-link" onClick={() => setHelpOpen(true)}>
          Aide clavier
        </button>
      )}
    </div>
  );
}
