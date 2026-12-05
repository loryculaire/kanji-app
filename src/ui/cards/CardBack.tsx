import type { ContentIndex } from '../../content/index';
import { exampleWords } from '../../domain/eligibility';
import type { ElementId, KanjiEntry, WordEntry } from '../../domain/types';
import './cards.css';

const list = (items: string[]) => items.join(', ');

/** Verso commun : tout sur l'élément (lectures, sens, décomposition ou exemples, mots « solo »). */
export function CardBack({ element, content, pool }: { element: ElementId; content: ContentIndex; pool: WordEntry[] }) {
  const kanji = content.kanji.get(element);
  if (kanji) return <KanjiBack kanji={kanji} pool={pool} />;
  const word = content.words.get(element);
  if (word) return <WordBack word={word} content={content} />;
  return null;
}

function KanjiBack({ kanji, pool }: { kanji: KanjiEntry; pool: WordEntry[] }) {
  const examples = exampleWords(kanji.id, pool);
  return (
    <section className="card-back" data-testid="verso">
      <p className="back-main" lang="ja">
        {kanji.id}
      </p>
      <p className="back-fr">{list(kanji.fr)}</p>
      <dl className="back-readings">
        {kanji.on.length > 0 && (
          <>
            <dt>on</dt>
            <dd lang="ja">{kanji.on.join('、')}</dd>
          </>
        )}
        {kanji.kun.length > 0 && (
          <>
            <dt>kun</dt>
            <dd lang="ja">{kanji.kun.join('、')}</dd>
          </>
        )}
      </dl>
      {kanji.solo.length > 0 && (
        <ul className="back-list">
          {kanji.solo.map((s) => (
            <li key={s.kana}>
              seul : <span lang="ja">{s.kana}</span>, {list(s.fr)}
            </li>
          ))}
        </ul>
      )}
      {examples.length > 0 && (
        <>
          <h2 className="back-title">Exemples</h2>
          <ul className="back-list">
            {examples.map((w) => (
              <li key={w.id}>
                <span lang="ja">
                  {w.written} {w.kana}
                </span>{' '}
                — {list(w.fr)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function WordBack({ word, content }: { word: WordEntry; content: ContentIndex }) {
  return (
    <section className="card-back" data-testid="verso">
      <p className="back-main" lang="ja">
        {word.written}
      </p>
      <p className="back-kana" lang="ja">
        {word.kana}
      </p>
      <p className="back-fr">{list(word.fr)}</p>
      <p className="back-decomp" data-testid="decomposition">
        {word.kanji.map((k, i) => {
          const fr = content.kanji.get(k)?.fr[0];
          return (
            <span key={k}>
              {i > 0 && ' + '}
              <span lang="ja">{k}</span>
              {fr && ` ${fr}`}
            </span>
          );
        })}
      </p>
    </section>
  );
}
