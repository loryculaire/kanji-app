import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FrFile } from '../../src/domain/types';
import { assemble } from './assemble';
import { kanjiOf, parseDeckCsv } from './csv';
import { validateFr } from './validateFr';

const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8');
const kanjiData = JSON.parse(fx('kanji.json'));
const decks = { 5: fx('n5.csv'), 4: fx('n4.csv') };
const fr5: FrFile = {
  kanji: { 日: ['jour'], 本: ['livre'], 食: ['manger'], 明: ['clair'] },
  words: { '本|ほん': ['livre'], '食べる|たべる': ['manger'], '明日|あした': ['demain'], '明日|あす': ['demain'] },
};
const fr4: FrFile = { kanji: { 映: ['refléter'] }, words: { '映画|えいが': ['film'] } };
const run = () =>
  assemble({
    kanjiData,
    decks,
    levels: [5, 4],
    fr: { 5: fr5, 4: fr4 },
    hasStrokes: (c) => c !== '日',
  });

describe('kanjiOf', () => {
  it('ignore les kana et 々', () => {
    expect(kanjiOf('食べる')).toEqual(['食']);
    expect(kanjiOf('時々')).toEqual(['時']);
  });
});

describe('parseDeckCsv', () => {
  it('prend la première forme et gère les guillemets', () => {
    const rows = parseDeckCsv(
      'expression,reading,meaning,tags,guid\n足; 脚,あし,"foot, leg",JLPT_N5,x',
      5,
    );
    expect(rows[0].written).toBe('足');
    expect(rows[0].en).toBe('foot, leg');
  });
  it('retire parenthèses et ～', () => {
    const rows = parseDeckCsv('expression,reading,meaning,tags,guid\n～円,えん,yen,t,x\n(お)茶,ちゃ,tea,t,y', 5);
    expect(rows.map((r) => r.written)).toEqual(['円', '茶']);
  });
});

describe('assemble', () => {
  const { levels, report, todo } = run();
  const l5 = levels.find((l) => l.level === 5)!;
  const l4 = levels.find((l) => l.level === 4)!;
  const words = [...l5.words, ...l4.words];

  it('exclut les mots en kana seuls et les compte', () => {
    expect(words.some((w) => w.written === 'ああ')).toBe(false);
    expect(report.kanaOnly).toBe(1);
  });
  it('rattache les mots d un seul kanji à leur kanji', () => {
    expect(words.some((w) => w.id === '本|ほん')).toBe(false);
    expect(l5.kanji.find((k) => k.id === '本')!.solo).toEqual([{ kana: 'ほん', fr: ['livre'] }]);
    expect(report.solo).toBe(1);
  });
  it('garde 食べる avec son kanji', () => {
    expect(words.find((w) => w.id === '食べる|たべる')!.kanji).toEqual(['食']);
  });
  it('dédoublonne un mot présent en N5 et N4 (niveau 5)', () => {
    expect(words.filter((w) => w.id === '食べる|たべる')).toHaveLength(1);
    expect(l5.words.some((w) => w.id === '食べる|たべる')).toBe(true);
    expect(l4.words.some((w) => w.id === '食べる|たべる')).toBe(false);
  });
  it('bloque un mot dont un kanji est d un niveau non chargé', () => {
    expect(words.some((w) => w.written === '遊ぶ')).toBe(false);
    expect(report.blockedWords).toContain('遊ぶ|あそぶ');
    expect(l4.words.some((w) => w.written === '時々')).toBe(false);
  });
  it('distingue 明日|あした et 明日|あす', () => {
    expect(words.filter((w) => w.written === '明日').map((w) => w.id).sort()).toEqual(['明日|あした', '明日|あす']);
  });
  it('signale le français et les tracés manquants', () => {
    expect(report.missingFr).toEqual(['画']);
    expect(report.missingStrokes).toEqual(['日']);
  });
  it('convertit les lectures on en katakana', () => {
    expect(l4.kanji.find((k) => k.id === '映')!.on).toEqual(['エイ']);
    expect(l4.kanji.find((k) => k.id === '映')!.kun).toEqual(['うつ.る']);
  });
  it('est stable d une exécution à l autre', () => {
    expect(run()).toEqual({ levels, report, todo });
  });
});

describe('validateFr', () => {
  it('accepte une entrée correcte', () => {
    expect(validateFr(fr5)).toEqual([]);
  });
  it('refuse vide, plus de 3 sens, sens trop long', () => {
    const errors = validateFr({
      kanji: { 日: [], 月: ['a', 'b', 'c', 'd'] },
      words: { 'x|y': ['un deux trois quatre cinq six sept'] },
    });
    expect(errors).toHaveLength(3);
  });
});
