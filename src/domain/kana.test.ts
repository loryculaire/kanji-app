import { describe, expect, it } from 'vitest';
import { checkWordReading, hasLatin, kanjiReadingAccepts, toHiragana } from './kana';
import type { KanjiEntry, WordEntry } from './types';

const ei: KanjiEntry = { id: '映', level: 1, fr: ['refléter'], on: ['エイ'], kun: ['うつ.る', 'は.える', '-ば.え'], solo: [] };
const hon: KanjiEntry = { id: '本', level: 1, fr: ['livre'], on: ['ホン'], kun: ['もと'], solo: [{ kana: 'ほん', fr: ['livre'] }] };

const word = (id: string, written: string, kana: string): WordEntry => ({ id, written, kana, level: 1, fr: [], kanji: [] });
const ashita = word('明日|あした', '明日', 'あした');
const asu = word('明日|あす', '明日', 'あす');
const asa = word('朝|あさ', '朝', 'あさ');
const words = [ashita, asu, asa];

describe('toHiragana', () => {
  it('convertit les katakana et retire les espaces', () => {
    expect(toHiragana(' エ イ ')).toBe('えい');
    expect(toHiragana('アシタ')).toBe('あした');
    expect(toHiragana('ｶﾞｲ')).toBe('がい');
    expect(toHiragana('ラーメン')).toBe('らーめん');
  });
});

describe('hasLatin', () => {
  it('détecte les lettres latines', () => {
    expect(hasLatin('eiga')).toBe(true);
    expect(hasLatin('えいが')).toBe(false);
    expect(hasLatin('ｅｉ')).toBe(true);
  });
});

describe('kanjiReadingAccepts', () => {
  it('accepte les lectures valides', () => {
    for (const ok of ['えい', 'エイ', ' えい ', 'うつ', 'うつる', 'はえる', 'ば', 'ばえ']) {
      expect(kanjiReadingAccepts(ei, ok), ok).toBe(true);
    }
  });
  it('refuse les autres saisies', () => {
    for (const ko of ['', '  ', 'かく', 'う', 'eiga', 'えいeiga']) {
      expect(kanjiReadingAccepts(ei, ko), ko).toBe(false);
    }
  });
  it('accepte la lecture d\'un mot solo', () => {
    expect(kanjiReadingAccepts(hon, 'ほん')).toBe(true);
    expect(kanjiReadingAccepts(hon, 'ホン')).toBe(true);
  });
});

describe('checkWordReading', () => {
  it('distingue correct, autre lecture et faux', () => {
    expect(checkWordReading(ashita, 'あした', words)).toBe('correct');
    expect(checkWordReading(ashita, 'アシタ', words)).toBe('correct');
    expect(checkWordReading(ashita, 'あす', words)).toBe('autre-lecture');
    expect(checkWordReading(ashita, 'あさ', words)).toBe('faux');
    expect(checkWordReading(ashita, '', words)).toBe('faux');
    expect(checkWordReading(ashita, 'アス', words)).toBe('autre-lecture');
    expect(checkWordReading(ashita, 'asu', words)).toBe('faux');
  });
});
