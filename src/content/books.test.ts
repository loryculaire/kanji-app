import { describe, expect, it } from 'vitest';
import { BOOKS } from './books';
import { loadContent } from './index';

describe('livres', () => {
  const content = loadContent();
  for (const book of BOOKS) {
    it(`${book.title} : chaque kanji existe dans le contenu, sans doublon dans le livre`, () => {
      const all = book.lessons.flatMap((l) => l.kanji);
      expect(all.filter((k) => !content.kanji.has(k))).toEqual([]);
      expect(new Set(all).size).toBe(all.length);
      expect(new Set(book.lessons.map((l) => l.label)).size).toBe(book.lessons.length);
    });
  }
  it('漢字たまご 初級 : 162 kanji en 16 groupes', () => {
    expect(BOOKS[0].lessons).toHaveLength(16);
    expect(BOOKS[0].lessons.flatMap((l) => l.kanji)).toHaveLength(162);
  });
});
