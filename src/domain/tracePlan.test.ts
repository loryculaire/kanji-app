import { describe, expect, it } from 'vitest';
import { planKanji, planWord } from './tracePlan';

const all = () => true;

describe('planWord', () => {
  it('trace les kanji d’un mot l’un après l’autre', () => {
    const p = planWord('映画', ['映', '画'], all);
    expect(p.steps).toEqual(['映', '画']);
    expect(p.parts).toEqual([
      { kind: 'kanji', char: '映', step: 0 },
      { kind: 'kanji', char: '画', step: 1 },
    ]);
    expect(p.missing).toEqual([]);
  });

  it('laisse les kana du mot à leur place', () => {
    const p = planWord('食べる', ['食'], all);
    expect(p.steps).toEqual(['食']);
    expect(p.parts).toEqual([
      { kind: 'kanji', char: '食', step: 0 },
      { kind: 'kana', text: 'べる' },
    ]);
  });

  it('kana au début et au milieu', () => {
    const p = planWord('お花見', ['花', '見'], all);
    expect(p.parts).toEqual([
      { kind: 'kana', text: 'お' },
      { kind: 'kanji', char: '花', step: 0 },
      { kind: 'kanji', char: '見', step: 1 },
    ]);
  });

  it('un kanji répété se trace à chaque occurrence ; 々 est donné', () => {
    expect(planWord('人々', ['人'], all).parts).toEqual([
      { kind: 'kanji', char: '人', step: 0 },
      { kind: 'kana', text: '々' },
    ]);
    expect(planWord('時時', ['時'], all).steps).toEqual(['時', '時']);
  });

  it('signale les kanji sans données de tracé, une seule fois chacun', () => {
    const p = planWord('映画映', ['映', '画'], (c) => c !== '映');
    expect(p.missing).toEqual(['映']);
  });

  it('un mot sans kanji à tracer est signalé comme non traçable', () => {
    const p = planWord('ある', [], all);
    expect(p.steps).toEqual([]);
    expect(p.missing).toEqual(['ある']);
  });
});

describe('planKanji', () => {
  it('un seul pas pour un kanji', () => {
    expect(planKanji('日', all)).toEqual({ parts: [{ kind: 'kanji', char: '日', step: 0 }], steps: ['日'], missing: [] });
  });
  it('signale un kanji sans données', () => {
    expect(planKanji('日', () => false).missing).toEqual(['日']);
  });
});
