import { describe, expect, it } from 'vitest';
import { buildIndex, loadContent } from './index';
import type { LevelContent, StrokeData } from '../domain/types';

const fixtures = import.meta.glob<LevelContent>('./fixtures/level-*.json', { eager: true, import: 'default' });
const fixtureStrokes = import.meta.glob<Record<string, StrokeData>>('./fixtures/strokes-*.json', { eager: true, import: 'default' });

describe('content', () => {
  it('works with no files', () => {
    const empty = buildIndex([], []);
    expect(empty.levels).toEqual([]);
    expect(empty.kanji.size).toBe(0);
  });
  it('loadContent returns an index', () => {
    expect(loadContent().kanji).toBeInstanceOf(Map);
  });
  it('discovers an added level file and orders levels 5 first', () => {
    const five: LevelContent = { level: 5, kanji: [{ id: '日', level: 5, fr: [], on: [], kun: [], solo: [] }], words: [] };
    const idx = buildIndex([...Object.values(fixtures), five], Object.values(fixtureStrokes));
    expect(idx.levels).toEqual([5, 3]);
    expect([...idx.kanji.keys()]).toEqual(['日', '犬']);
    expect(idx.strokes.has('犬')).toBe(true);
  });
});
