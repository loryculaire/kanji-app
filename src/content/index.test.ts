import { describe, expect, it } from 'vitest';
import { buildIndex, loadContent } from './index';
import type { LevelContent, StrokeData } from '../domain/types';

const fixtures = import.meta.glob<LevelContent>('./fixtures/level-*.json', { eager: true, import: 'default' });
const fixtureStrokes = import.meta.glob<Record<string, StrokeData>>('./fixtures/strokes-*.json', { eager: true, import: 'default' });

const kanji = (id: string, level: 1 | 2 | 3 | 4 | 5) => ({ id, level, fr: [], on: [], kun: [], solo: [] });

describe('buildIndex', () => {
  it('sans fichier : index vide', () => {
    const empty = buildIndex([], []);
    expect(empty.levels).toEqual([]);
    expect(empty.kanji.size).toBe(0);
    expect(empty.words.size).toBe(0);
    expect(empty.strokes.size).toBe(0);
  });

  it('découvre un niveau ajouté et range les niveaux de 5 vers 1, quel que soit l’ordre des fichiers', () => {
    const five: LevelContent = { level: 5, kanji: [kanji('日', 5)], words: [] };
    const idx = buildIndex([...Object.values(fixtures), five], Object.values(fixtureStrokes));
    expect(idx.levels).toEqual([5, 3]);
    expect([...idx.kanji.keys()]).toEqual(['日', '犬']);
    expect(idx.strokes.get('犬')).toEqual(fixtureStrokes['./fixtures/strokes-3.json']['犬']);
  });

  it('dans un niveau, garde l’ordre du fichier ; mots et tracés fusionnés de tous les fichiers', () => {
    const four: LevelContent = {
      level: 4,
      kanji: [kanji('本', 4), kanji('木', 4)],
      words: [{ id: '本木|もとき', written: '本木', kana: 'もとき', level: 4, fr: ['x'], kanji: ['本', '木'] }],
    };
    const one: LevelContent = { level: 1, kanji: [kanji('鬱', 1)], words: [] };
    const s: StrokeData = { strokes: ['M 0 0'], medians: [[[0, 0]]] };
    const idx = buildIndex([one, four], [{ 本: s }, { 鬱: s }]);
    expect(idx.levels).toEqual([4, 1]);
    expect([...idx.kanji.keys()]).toEqual(['本', '木', '鬱']);
    expect([...idx.words.keys()]).toEqual(['本木|もとき']);
    expect(idx.strokes.has('本')).toBe(true);
    expect(idx.strokes.has('鬱')).toBe(true);
    expect(idx.strokes.has('木')).toBe(false);
  });
});

describe('loadContent (contenu généré, quel que soit le nombre de niveaux)', () => {
  const c = loadContent();

  it('charge au moins N5 et N4, niveaux rangés de 5 vers 1 sans doublon', () => {
    expect(c.levels).toEqual(expect.arrayContaining([5, 4]));
    expect(c.levels).toEqual([...c.levels].sort((a, b) => b - a));
    expect(new Set(c.levels).size).toBe(c.levels.length);
    expect(c.kanji.size).toBeGreaterThan(0);
    expect(c.words.size).toBeGreaterThan(0);
  });

  it('chaque kanji a son tracé, un niveau chargé, au moins un sens', () => {
    for (const k of c.kanji.values()) {
      expect(c.strokes.has(k.id), k.id).toBe(true);
      expect(c.levels, k.id).toContain(k.level);
      expect(k.fr.length, k.id).toBeGreaterThan(0);
    }
  });

  it('chaque mot : identifiant « forme|lecture », kanji tous présents dans le contenu, au moins un sens', () => {
    for (const w of c.words.values()) {
      expect(w.id).toBe(`${w.written}|${w.kana}`);
      expect(w.kanji.length, w.id).toBeGreaterThan(0);
      for (const k of w.kanji) expect(c.kanji.has(k), `${w.id} : ${k}`).toBe(true);
      expect(w.fr.length, w.id).toBeGreaterThan(0);
    }
  });

  it('tracés au format hanzi-writer : autant de médianes que de traits', () => {
    for (const [id, s] of c.strokes) {
      expect(s.strokes.length, id).toBeGreaterThan(0);
      expect(s.medians.length, id).toBe(s.strokes.length);
    }
  });
});
