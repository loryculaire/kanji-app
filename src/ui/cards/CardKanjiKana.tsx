import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { checkWordReading, hasKanji, hasLatin, kanjiReadingAccepts, otherReadings } from '../../domain/kana';
import { hasOtherReading } from '../../domain/eligibility';
import * as repo from '../../storage/repo';
import { KeyboardHelp } from '../KeyboardHelp';
import { CardBack } from './CardBack';
import type { CardProps } from './cardProps';
import { RatingBar } from './RatingBar';
import './cards.css';

type Outcome = 'juste' | 'faux';

/** Délai sans `compositionend` après lequel une validation en attente est faite quand même. */
const COMPOSITION_TIMEOUT_MS = 600;

/** Aide déjà montrée pendant cette session de l'app : même si l'écriture en base échoue, pas de réouverture. */
let helpHandled = false;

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
  const composing = useRef(false);
  const submitAfter = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  // Le clavier reste ouvert d'une carte à l'autre : le champ prend le focus à chaque carte.
  useEffect(() => {
    input.current?.focus();
  }, []);

  // Première carte de l'exercice : l'aide s'ouvre d'elle-même, une seule fois (mémorisé en base).
  useEffect(() => {
    if (helpHandled) return;
    void (async () => {
      try {
        if (helpHandled || (await repo.keyboardHelpSeen())) return;
        helpHandled = true;
        setHelpOpen(true);
        await repo.markKeyboardHelpSeen();
      } catch {
        /* l'aide reste disponible à la demande */
      } finally {
        helpHandled = true;
      }
    })();
  }, []);

  // Autre lecture et indice de sens : toutes les lectures connues de cette forme écrite, pas seulement la sélection.
  const allWords = useMemo(() => [...content.words.values()], [content]);

  if (!word && !kanji) {
    return (
      <p className="error" role="alert">
        Carte introuvable : {elementId}
      </p>
    );
  }
  const front = word ? word.written : elementId;

  const refuse = (text: string, help: boolean) => {
    setMessage(text);
    if (help) setHelpOpen(true);
    input.current?.focus();
  };

  /** Fin de composition (réelle, perdue ou abandonnée) : valide ce qui était en attente. */
  const flush = () => {
    composing.current = false;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (!submitAfter.current) return;
    submitAfter.current = false;
    // Valeur lue dans le champ lui-même : celle de l'événement peut être périmée (`input` arrive parfois après).
    if (input.current) submit(input.current.value);
  };
  const flushLater = (ms: number) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(flush, ms);
  };

  const submit = (text: string = input.current?.value ?? value) => {
    if (text.trim() === '' || outcome) return;
    // Composition IME en cours : le texte n'est pas converti. On attend la fin ; si `compositionend`
    // n'arrive jamais (blur, composition annulée), le délai ou la perte de focus valide quand même.
    if (composing.current) {
      submitAfter.current = true;
      flushLater(COMPOSITION_TIMEOUT_MS);
      return;
    }
    if (hasLatin(text)) return refuse('Ce sont des lettres latines : passe au clavier japonais.', true);
    if (hasKanji(text)) return refuse('Tape la lecture en hiragana.', false);
    setTyped(text);
    if (word) {
      const verdict = checkWordReading(word, text, allWords);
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
    setOutcome(kanji && kanjiReadingAccepts(kanji, text) ? 'juste' : 'faux');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Pendant une composition IME, Entrée valide le candidat : on ne soumet pas.
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submit();
    }
  };

  if (outcome) {
    const others = kanji && outcome === 'juste' ? otherReadings(kanji, typed) : [];
    return (
      <div className="card">
        <p className={`typed-result typed-${outcome}`} data-testid="resultat" role="status">
          {outcome === 'juste' ? (
            'Juste'
          ) : (
            <>
              Faux : tu as tapé « <span lang="ja">{typed}</span> »
            </>
          )}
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
        {word && hasOtherReading(word, allWords) && <span className="front-fr">{word.fr.join(', ')}</span>}
      </div>
      {message && (
        <p className="typed-result typed-info" data-testid="resultat" role="status">
          {message}
        </p>
      )}
      {helpOpen && <KeyboardHelp
          onClose={() => {
            setHelpOpen(false);
            input.current?.focus();
          }}
        />}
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
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={() => {
          composing.current = false;
          // « Valider » pressé pendant la composition : après un tick, on valide le texte converti.
          if (submitAfter.current) flushLater(0);
        }}
        onBlur={flush}
      />
      <button type="button" className="btn btn-primary card-show" disabled={value.trim() === ''} onClick={() => submit()}>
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
