import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FrFile } from '../../src/domain/types';
import { assemble, nounReading } from './assemble';
import { kanjiOf, parseDeck } from './csv';
import { validateFr } from './validateFr';

const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n), 'utf8');
const kanjiData = JSON.parse(fx('kanji.json'));
const decks = { 5: fx('n5.csv'), 4: fx('n4.csv') };
const fr5: FrFile = {
  kanji: { 日: ['jour'], 本: ['livre'], 食: ['manger'], 明: ['clair'], 分: ['part'] },
  words: { '本|ほん': ['livre'], '食べる|たべる': ['manger'], '明日|あした': ['demain'], '明日|あす': ['demain'], '分かる|わかる': ['comprendre'], '旧|x': ['inconnu'] },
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

describe('parseDeck', () => {
  it('prend la première forme et gère les guillemets', () => {
    const { rows } = parseDeck('expression,reading,meaning,tags,guid\n足; 脚,あし,"foot, leg",JLPT_N5,x');
    expect(rows[0].written).toBe('足');
    expect(rows[0].en).toBe('foot, leg');
  });
  it('retire parenthèses et ～', () => {
    const { rows } = parseDeck('expression,reading,meaning,tags,guid\n～円,えん,yen,t,x\n(お)茶,ちゃ,tea,t,y');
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
    expect(report.blockedByLevel).toContain('遊ぶ|あそぶ');
    expect(l4.words.some((w) => w.written === '時々')).toBe(false);
  });
  it('replie jlpt_old 4 sur le niveau 5 et rend les mots utilisables', () => {
    expect(l5.kanji.some((k) => k.id === '分')).toBe(true);
    expect(l5.words.find((w) => w.id === '分かる|わかる')!.kanji).toEqual(['分']);
  });
  it('sans niveau (même après repli) : mot dans blockedNoLevel', () => {
    expect([...report.blockedNoLevel].sort()).toEqual(['亜鉛|あえん', '旧式|きゅうしき', '時々|ときどき']);
    expect(report.blockedByLevel).toEqual(['遊ぶ|あそぶ']);
    expect(words.some((w) => w.written === '旧式')).toBe(false);
  });
  it('la surcharge prime sur la source', () => {
    const o = assemble({
      kanjiData,
      decks,
      levels: [5, 4],
      fr: { 5: fr5, 4: fr4 },
      levelOverrides: { 遊: 4, 日: 4, 旧: 5 },
    });
    const ids = (lv: number) => o.levels.find((l) => l.level === lv)!.kanji.map((k) => k.id);
    expect(ids(4)).toContain('遊');
    expect(ids(4)).toContain('日');
    expect(ids(5)).not.toContain('日');
    expect(ids(5)).toContain('旧');
    expect(o.report.blockedByLevel).not.toContain('遊ぶ|あそぶ');
    expect(o.report.blockedNoLevel).toContain('亜鉛|あえん');
  });
  it('signale le français inconnu et les lignes écartées', () => {
    expect(report.unknownFr).toEqual(['N5 旧|x']);
    expect(report.skippedRows).toBe(1);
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

describe('nounReading', () => {
  it('retire する de la lecture d\'un nom écrit sans する', () => {
    expect(nounReading('運動', 'うんどうする')).toBe('うんどう');
  });
  it('garde la lecture d\'un verbe écrit avec する, et les lectures sans する', () => {
    expect(nounReading('愛する', 'あいする')).toBe('あいする');
    expect(nounReading('運動', 'うんどう')).toBe('うんどう');
  });
});
