import { describe, expect, it } from 'vitest';
import {
  applyAnswer, applyFreeAnswer, buildCalendarQueue, emptyQueueReason, pickNext, type CardState, type QueueInput,
} from './queue';
import { scopeCards } from './eligibility';
import { emptyCard, isLearning } from './scheduler';
import { studyDay } from './day';
import { buildIndex } from '../content/index';
import { answered, DAY, kanji, manyKanji, mapOf, MIN, NOW, smallContent, withDue } from './queue.fixtures';

function input(over: Partial<QueueInput>): QueueInput {
  return {
    scope: [],
    states: new Map(),
    now: NOW,
    newPerDay: 20,
    random: () => 0, // ordre du contenu, pour des attentes stables
    introducedToday: [],
    content: smallContent(),
    ...over,
  };
}

const yesterday = new Date(+NOW - DAY);

describe('buildCalendarQueue : nouvelles cartes', () => {
  it('quota : 30 cartes de lecture jamais introduites, newPerDay 20, 5 introduites aujourd’hui → 15', () => {
    const { ids, content } = manyKanji(35);
    const scope = scopeCards(new Set(ids.slice(0, 30)), content, 'lecture');
    expect(scope).toHaveLength(30);
    // les 5 cartes introduites aujourd'hui sont hors du périmètre : le quota est global à l'app
    const introducedToday = ids.slice(30).map((id) => `${id}#lecture`);
    const states = mapOf(introducedToday.map((c) => answered(c, NOW, ['good'])));
    const q = buildCalendarQueue(input({ scope, states, content, introducedToday }));
    expect(q.fresh).toEqual(scope.slice(0, 15));
    expect(q.due).toEqual([]);
  });

  it('quota épuisé ou dépassé → aucune nouvelle carte, sans erreur', () => {
    const { ids, content } = manyKanji(10);
    const scope = scopeCards(new Set(ids), content, 'lecture');
    const introducedToday = Array.from({ length: 25 }, (_, i) => `x${i}#lecture`);
    expect(buildCalendarQueue(input({ scope, content, introducedToday })).fresh).toEqual([]);
    expect(buildCalendarQueue(input({ scope, content, newPerDay: 0 })).fresh).toEqual([]);
  });

  it('un seul nouvel exercice par élément : cartes de 映 en « all » → 映#lecture', () => {
    const scope = scopeCards(new Set(['映']), smallContent(), 'all');
    expect(scope).toEqual(['映#lecture', '映#ecriture', '映#kanji-kana']);
    expect(buildCalendarQueue(input({ scope })).fresh).toEqual(['映#lecture']);
  });

  it('pour un élément déjà commencé, sert l’exercice suivant dans l’ordre', () => {
    const scope = scopeCards(new Set(['映']), smallContent(), 'all');
    const states = mapOf([answered('映#lecture', new Date(+NOW - 3 * DAY), ['good'])]);
    expect(buildCalendarQueue(input({ scope, states })).fresh).toEqual(['映#ecriture']);
  });

  it('séance sur un seul exercice : scope = [映#ecriture] → [映#ecriture]', () => {
    expect(buildCalendarQueue(input({ scope: ['映#ecriture'] })).fresh).toEqual(['映#ecriture']);
  });

  it('élément déjà introduit aujourd’hui → aucune autre carte de cet élément dans fresh', () => {
    const scope = scopeCards(new Set(['映']), smallContent(), 'all');
    const states = mapOf([answered('映#lecture', NOW, ['good'])]);
    const q = buildCalendarQueue(input({ scope, states, introducedToday: ['映#lecture'] }));
    expect(q.fresh).toEqual([]);
    expect(q.due).toEqual(['映#lecture']);
  });

  it('élément introduit aujourd’hui d’après les états mais absent de introducedToday → exclu et compté', () => {
    const scope = scopeCards(new Set(['映', '画']), smallContent(), 'all');
    const earlier = new Date(+NOW - 2 * 60 * MIN); // 8 h, même journée d'étude
    const states = mapOf([answered('映#lecture', earlier, ['good', 'good'])]);
    expect(states.get('映#lecture')!.introducedOn).toBe(studyDay(NOW));
    // 映 déjà commencé aujourd'hui : pas de 映#ecriture
    expect(buildCalendarQueue(input({ scope, states })).fresh).toEqual(['画#lecture']);
    // et la carte compte dans le quota, sans double compte si elle figure aussi dans la liste
    expect(buildCalendarQueue(input({ scope, states, newPerDay: 1 })).fresh).toEqual([]);
    expect(buildCalendarQueue(input({ scope, states, newPerDay: 2, introducedToday: ['映#lecture'] })).fresh).toEqual([
      '画#lecture',
    ]);
  });

  it('mot bloqué tant que 映 et 画 n’ont pas chacun une carte introduite', () => {
    const content = smallContent();
    const scope = scopeCards(new Set(['映', '画']), content, 'lecture');
    expect(scope).toContain('映画|えいが#lecture');
    const W = '映画|えいが#lecture';
    const past = new Date(+NOW - 3 * DAY);

    expect(buildCalendarQueue(input({ scope })).fresh).toEqual(['映#lecture', '画#lecture']);

    const only映 = mapOf([answered('映#lecture', past, ['easy'])]);
    expect(buildCalendarQueue(input({ scope, states: only映 })).fresh).not.toContain(W);

    // 画 vu seulement en révision libre : toujours pas introduit
    const free画 = mapOf([answered('映#lecture', past, ['easy']), applyFreeAnswer(undefined, '画#lecture', past)]);
    expect(buildCalendarQueue(input({ scope, states: free画 })).fresh).not.toContain(W);

    // 画 introduit par un autre exercice, hors du périmètre de la séance : compte
    const both = mapOf([answered('映#lecture', past, ['easy']), answered('画#ecriture', past, ['easy'])]);
    expect(buildCalendarQueue(input({ scope, states: both })).fresh).toEqual(['画#lecture', W]);
  });

  it('ordre : kanji avant mots, puis N5 avant N3, puis ordre du contenu', () => {
    const content = smallContent();
    const scope = [...scopeCards(new Set(['映', '画', '日', '本']), content, 'lecture')].reverse();
    const past = new Date(+NOW - 3 * DAY);
    const states = mapOf([
      answered('日#ecriture', past, ['easy']),
      answered('本#ecriture', past, ['easy']),
      answered('映#ecriture', past, ['easy']),
      answered('画#ecriture', past, ['easy']),
    ]);
    const q = buildCalendarQueue(input({ scope, states, content }));
    expect(q.fresh).toEqual([
      '日#lecture',
      '本#lecture',
      '映#lecture',
      '画#lecture',
      '日本|にほん#lecture',
      '映画|えいが#lecture',
    ]);
  });

  it('trie par niveau de l’entrée même si le fichier de contenu les mélange', () => {
    const content = buildIndex([{ level: 3, kanji: [kanji('映', 3), kanji('日', 5)], words: [] }], []);
    const scope = ['映#lecture', '日#lecture'];
    expect(buildCalendarQueue(input({ scope, content })).fresh).toEqual(['日#lecture', '映#lecture']);
  });

  it('le quota prend les cartes dans l’ordre de priorité', () => {
    const content = smallContent();
    const scope = scopeCards(new Set(['映', '画', '日', '本']), content, 'lecture');
    expect(buildCalendarQueue(input({ scope, content, newPerDay: 2 })).fresh).toEqual(['日#lecture', '本#lecture']);
  });

  it('une carte vue seulement en révision libre reste nouvelle', () => {
    const states = mapOf([applyFreeAnswer(undefined, '映#lecture', yesterday)]);
    const q = buildCalendarQueue(input({ scope: ['映#lecture'], states }));
    expect(q.fresh).toEqual(['映#lecture']);
    expect(q.due).toEqual([]);
  });
});

describe('buildCalendarQueue : cartes dues', () => {
  const acquired = answered('映#lecture', new Date(+NOW - 30 * DAY), ['easy']);

  it('carte acquise à échéance hier → due ; demain → pas due ; en apprentissage → due', () => {
    expect(isLearning(acquired.fsrs)).toBe(false);
    const scope = ['映#lecture'];
    const due = (s: CardState) => buildCalendarQueue(input({ scope, states: mapOf([s]) })).due;
    expect(due(withDue(acquired, yesterday))).toEqual(['映#lecture']);
    expect(due(withDue(acquired, new Date(+NOW + DAY)))).toEqual([]);
    const learning = answered('映#lecture', NOW, ['good']);
    expect(isLearning(learning.fsrs)).toBe(true);
    expect(+learning.fsrs.due).toBeGreaterThan(+NOW);
    expect(due(learning)).toEqual(['映#lecture']);
  });

  it('échéance plus tard dans la même journée d’étude → due', () => {
    const scope = ['映#lecture'];
    const tonight = new Date(2026, 11, 5, 23, 0);
    const after4am = new Date(2026, 11, 6, 4, 0);
    const before4am = new Date(2026, 11, 6, 3, 59);
    const due = (d: Date) => buildCalendarQueue(input({ scope, states: mapOf([withDue(acquired, d)]) })).due;
    expect(due(tonight)).toEqual(scope);
    expect(due(before4am)).toEqual(scope);
    expect(due(after4am)).toEqual([]);
  });

  it('carte en apprentissage dont l’échéance tombe dans la journée d’étude suivante → due', () => {
    const before4 = new Date(2026, 11, 6, 3, 55); // journée d'étude du 5
    const s = applyAnswer(undefined, '映#lecture', 'good', before4);
    expect(isLearning(s.fsrs)).toBe(true);
    expect(+new Date(s.fsrs.due)).toBe(+new Date(2026, 11, 6, 4, 5));
    expect(studyDay(new Date(s.fsrs.due))).toBe('2026-12-06');
    const q = buildCalendarQueue(input({ scope: ['映#lecture'], states: mapOf([s]), now: new Date(2026, 11, 6, 3, 58) }));
    expect(q.due).toEqual(['映#lecture']);
  });

  it('avant 4 h : échéance à 3 h, maintenant 2 h → due', () => {
    const at2 = new Date(2026, 11, 6, 2, 0);
    const s = withDue(acquired, new Date(2026, 11, 6, 3, 0));
    const q = buildCalendarQueue(input({ scope: ['映#lecture'], states: mapOf([s]), now: at2 }));
    expect(q.due).toEqual(['映#lecture']);
  });

  it('trie par échéance croissante et accepte des états relus du JSON', () => {
    const scope = ['映#lecture', '画#lecture', '日#lecture'];
    const states = mapOf([
      withDue(acquired, new Date(+NOW - 1 * DAY)),
      withDue({ ...acquired, cardId: '画#lecture' }, new Date(+NOW - 5 * DAY)),
      withDue({ ...acquired, cardId: '日#lecture' }, new Date(+NOW - 3 * DAY)),
    ]);
    const revived = new Map<string, CardState>(JSON.parse(JSON.stringify([...states])));
    expect(typeof revived.get('映#lecture')!.fsrs.due).toBe('string');
    const q = buildCalendarQueue(input({ scope, states: revived }));
    expect(q.due).toEqual(['画#lecture', '日#lecture', '映#lecture']);
    expect(q.fresh).toEqual([]);
  });

  it('trois semaines d’absence : 400 cartes à échéance → toutes dans due, sans erreur', () => {
    const { ids, content } = manyKanji(134);
    const scope = scopeCards(new Set(ids), content, 'all').slice(0, 400);
    expect(scope).toHaveLength(400);
    const start = new Date(+NOW - 40 * DAY);
    const states = mapOf(
      scope.map((c, i) => withDue(answered(c, start, ['easy']), new Date(+NOW - 21 * DAY + i * 60 * MIN))),
    );
    const now = new Date(+NOW + 21 * DAY);
    const q = buildCalendarQueue(input({ scope, states, content, now }));
    expect(q.due).toHaveLength(400);
    expect(new Set(q.due)).toEqual(new Set(scope));
    expect(q.due).toEqual(scope);
    // toutes les cartes du périmètre sont déjà introduites : aucune nouvelle
    expect(q.fresh).toEqual([]);
  });

  it('état orphelin (hors scope et hors contenu) et carte de scope sans élément → ignorés', () => {
    const orphan = withDue({ ...acquired, cardId: '幽#lecture' }, yesterday);
    const outOfScope = withDue({ ...acquired, cardId: '画#lecture' }, yesterday);
    const states = mapOf([withDue(acquired, yesterday), orphan, outOfScope]);
    const q = buildCalendarQueue(input({ scope: ['映#lecture', '霊#lecture', '霊#ecriture'], states }));
    expect(q.due).toEqual(['映#lecture']);
    expect(q.fresh).toEqual([]);
    const q2 = buildCalendarQueue(input({ scope: ['幽#lecture', '映#ecriture'], states }));
    expect(q2.due).toEqual([]);
    // 映 a une carte introduite, mais pas aujourd'hui : son exercice suivant peut être servi
    expect(q2.fresh).toEqual(['映#ecriture']);
  });
});

describe('pickNext', () => {
  const review = withDue(answered('映#lecture', new Date(+NOW - 30 * DAY), ['easy']), yesterday);
  const learningDue = withDue(answered('画#lecture', new Date(+NOW - 20 * MIN), ['good']), new Date(+NOW - MIN));
  const learningSoon = answered('日#lecture', new Date(+NOW - 2 * MIN), ['good']); // échéance dans 8 min
  const learningLater = answered('本#lecture', NOW, ['good']); // échéance dans 10 min

  it('apprentissage échu avant révision, révision avant nouvelle, nouvelle avant attente', () => {
    const states = mapOf([review, learningDue, learningSoon]);
    expect(pickNext({ due: ['映#lecture', '画#lecture', '日#lecture'], fresh: ['映画|えいが#lecture'] }, states, NOW)).toBe(
      '画#lecture',
    );
    expect(pickNext({ due: ['日#lecture', '映#lecture'], fresh: ['映画|えいが#lecture'] }, states, NOW)).toBe('映#lecture');
    expect(pickNext({ due: ['日#lecture'], fresh: ['映画|えいが#lecture'] }, states, NOW)).toBe('映画|えいが#lecture');
  });

  it('seules des cartes en attente → renvoie la plus proche', () => {
    const states = mapOf([learningLater, learningSoon]);
    expect(pickNext({ due: ['本#lecture', '日#lecture'], fresh: [] }, states, NOW)).toBe('日#lecture');
  });

  it('rien → null', () => {
    expect(pickNext({ due: [], fresh: [] }, new Map(), NOW)).toBeNull();
  });

  it('ne modifie pas ses arguments', () => {
    const states = mapOf([review, learningDue]);
    const remaining = { due: ['映#lecture', '画#lecture'], fresh: ['日#lecture'] };
    const copy = structuredClone(remaining);
    const statesCopy = structuredClone([...states]);
    pickNext(remaining, states, NOW);
    expect(remaining).toEqual(copy);
    expect([...states]).toEqual(statesCopy);
  });
});

describe('pickNext : classement d’après l’état courant', () => {
  const past = new Date(+NOW - 30 * DAY);

  it('une carte de due répondue jusqu’à sortir de l’apprentissage n’est plus servie', () => {
    const review = withDue(answered('映#lecture', past, ['easy']), yesterday);
    const remaining = { due: ['映#lecture'], fresh: [] };
    let states = mapOf([review]);
    expect(pickNext(remaining, states, NOW)).toBe('映#lecture');
    states = mapOf([applyAnswer(review, '映#lecture', 'good', NOW)]);
    expect(pickNext(remaining, states, NOW)).toBeNull();

    // carte de due en réapprentissage : servie tant qu'elle y est, plus ensuite
    let lapsed = applyAnswer(review, '映#lecture', 'again', NOW);
    expect(pickNext(remaining, mapOf([lapsed]), NOW)).toBe('映#lecture');
    let t = NOW;
    while (isLearning(lapsed.fsrs)) {
      t = new Date(lapsed.fsrs.due);
      lapsed = applyAnswer(lapsed, '映#lecture', 'good', t);
    }
    expect(pickNext(remaining, mapOf([lapsed]), t)).toBeNull();
  });

  it('une carte de fresh déjà répondue n’est plus servie comme nouvelle', () => {
    const remaining = { due: [], fresh: ['映#lecture', '画#lecture'] };
    const s = applyAnswer(undefined, '映#lecture', 'easy', NOW);
    expect(isLearning(s.fsrs)).toBe(false);
    expect(pickNext(remaining, mapOf([s]), NOW)).toBe('画#lecture');
  });

  it('une carte de fresh répondue « À revoir » revient comme carte d’apprentissage, remaining intact', () => {
    const remaining = { due: [], fresh: ['映#lecture', '画#lecture'] };
    const states = mapOf([applyAnswer(undefined, '映#lecture', 'again', NOW)]); // échéance dans 1 min
    expect(pickNext(remaining, states, NOW)).toBe('画#lecture'); // nouvelle avant apprentissage en attente
    expect(pickNext(remaining, states, new Date(+NOW + 2 * MIN))).toBe('映#lecture'); // échue : avant la nouvelle
    expect(pickNext({ due: [], fresh: ['映#lecture'] }, states, NOW)).toBe('映#lecture'); // seule en attente
  });

  it('une carte non introduite placée dans due est ignorée', () => {
    expect(pickNext({ due: ['映#lecture'], fresh: [] }, new Map(), NOW)).toBeNull();
    const free = mapOf([applyFreeAnswer(undefined, '映#lecture', NOW)]);
    expect(pickNext({ due: ['映#lecture'], fresh: [] }, free, NOW)).toBeNull();
  });

  it('plusieurs cartes d’apprentissage échues → la plus ancienne d’abord', () => {
    const a = withDue(answered('映#lecture', past, ['good']), new Date(+NOW - 2 * MIN));
    const b = withDue(answered('画#lecture', past, ['good']), new Date(+NOW - 9 * MIN));
    const c = withDue(answered('日#lecture', past, ['good']), new Date(+NOW - 5 * MIN));
    const remaining = { due: ['映#lecture', '画#lecture', '日#lecture'], fresh: [] };
    expect(pickNext(remaining, mapOf([a, b, c]), NOW)).toBe('画#lecture');
  });

  it('plusieurs révisions → échéance croissante, quel que soit l’ordre de la liste', () => {
    const base = answered('映#lecture', past, ['easy']);
    const a = withDue(base, new Date(+NOW - 1 * DAY));
    const b = withDue({ ...base, cardId: '画#lecture' }, new Date(+NOW - 4 * DAY));
    const c = withDue({ ...base, cardId: '日#lecture' }, new Date(+NOW - 2 * DAY));
    const remaining = { due: ['映#lecture', '日#lecture', '画#lecture'], fresh: [] };
    expect(pickNext(remaining, mapOf([a, b, c]), NOW)).toBe('画#lecture');
  });

  it('séance simulée : remaining jamais modifié, chaque carte servie, fin par null en un nombre borné d’étapes', () => {
    const content = smallContent();
    const scope = scopeCards(new Set(['映', '画', '日', '本']), content, 'all');
    const states = mapOf([
      withDue(answered('日#lecture', past, ['easy']), new Date(+NOW - 2 * DAY)),
      withDue(answered('本#lecture', past, ['easy']), new Date(+NOW - 1 * DAY)),
      answered('映#ecriture', new Date(+NOW - 3 * DAY), ['easy']), // pas due aujourd'hui
    ]);
    const remaining = buildCalendarQueue(input({ scope, states, content }));
    expect(remaining.due).toEqual(['日#lecture', '本#lecture']);
    expect(remaining.fresh.length).toBeGreaterThan(0);
    const frozen = structuredClone(remaining);

    const served = new Map<string, number>();
    let clock = NOW;
    let steps = 0;
    for (;;) {
      const c = pickNext(remaining, states, clock);
      if (c === null) break;
      steps++;
      expect(steps).toBeLessThanOrEqual(100);
      const n = served.get(c) ?? 0;
      served.set(c, n + 1);
      // « À revoir » au premier passage, « Correct » ensuite
      states.set(c, applyAnswer(states.get(c), c, n === 0 ? 'again' : 'good', clock));
      clock = new Date(+clock + MIN);
    }
    expect(remaining).toEqual(frozen);
    for (const c of [...remaining.due, ...remaining.fresh]) expect(served.get(c)).toBeGreaterThanOrEqual(2);
    for (const c of served.keys()) expect([...remaining.due, ...remaining.fresh]).toContain(c);
    for (const c of [...remaining.due, ...remaining.fresh]) expect(isLearning(states.get(c)!.fsrs)).toBe(false);
  });
});

describe('applyAnswer / applyFreeAnswer', () => {
  it('applyAnswer sur carte neuve : introducedOn = studyDay(now), exposures 1', () => {
    const s = applyAnswer(undefined, '映#lecture', 'good', NOW);
    expect(s.cardId).toBe('映#lecture');
    expect(s.introducedOn).toBe(studyDay(NOW));
    expect(s.exposures).toBe(1);
    expect(+s.fsrs.due - +NOW).toBe(10 * MIN);
  });

  it('applyAnswer à 2 h : journée d’étude de la veille ; une seconde réponse garde introducedOn', () => {
    const night = new Date(2026, 11, 6, 2, 0);
    const s1 = applyAnswer(undefined, '映#lecture', 'good', night);
    expect(s1.introducedOn).toBe('2026-12-05');
    const s2 = applyAnswer(s1, '映#lecture', 'good', new Date(2026, 11, 7, 9, 0));
    expect(s2.introducedOn).toBe('2026-12-05');
    expect(s2.exposures).toBe(2);
    expect(s1.exposures).toBe(1); // pas de mutation
  });

  it('applyAnswer sur une carte vue en révision libre : l’introduit et cumule les expositions', () => {
    const free = applyFreeAnswer(undefined, '映#lecture', yesterday);
    const s = applyAnswer(free, '映#lecture', 'good', NOW);
    expect(s.introducedOn).toBe(studyDay(NOW));
    expect(s.exposures).toBe(2);
  });

  it('applyFreeAnswer : exposures +1, fsrs et introducedOn inchangés', () => {
    const s = answered('映#lecture', yesterday, ['good', 'good']);
    const f = applyFreeAnswer(s, '映#lecture', NOW);
    expect(f.exposures).toBe(s.exposures + 1);
    expect(f.fsrs).toEqual(s.fsrs);
    expect(f.introducedOn).toBe(s.introducedOn);
    expect(s.exposures).toBe(2); // pas de mutation
  });

  it('applyFreeAnswer sur carte inconnue : introducedOn reste null', () => {
    const f = applyFreeAnswer(undefined, '映#ecriture', NOW);
    expect(f).toEqual({ cardId: '映#ecriture', fsrs: emptyCard(NOW), introducedOn: null, exposures: 1 });
    expect(applyFreeAnswer(f, '映#ecriture', NOW).introducedOn).toBeNull();
  });
});

describe('emptyQueueReason : pourquoi rien n’est servi', () => {
  it('sélection neuve, « Rappel » : les mots attendent que leurs kanji soient vus', () => {
    const scope = scopeCards(new Set(['映', '画']), smallContent(), 'rappel');
    expect(scope).toEqual(['映画|えいが#rappel']);
    expect(buildCalendarQueue(input({ scope })).fresh).toEqual([]);
    expect(emptyQueueReason(input({ scope }))).toBe('kanji-non-vus');
  });

  it('un seul kanji du mot vu : toujours en attente ; les deux vus : plus de raison (le mot est servi)', () => {
    const scope = scopeCards(new Set(['映', '画']), smallContent(), 'kana-kanji');
    const old = new Date(+NOW - 3 * DAY);
    const one = mapOf([answered('映#lecture', old, ['good'])]);
    expect(emptyQueueReason(input({ scope, states: one }))).toBe('kanji-non-vus');
    const both = mapOf([answered('映#lecture', old, ['good']), answered('画#lecture', old, ['good'])]);
    expect(buildCalendarQueue(input({ scope, states: both })).fresh).toEqual(['映画|えいが#kana-kanji']);
    expect(emptyQueueReason(input({ scope, states: both }))).toBeNull();
  });

  it('quota du jour atteint : « quota », même pour des mots en attente', () => {
    const { ids, content } = manyKanji(25);
    const introducedToday = ids.slice(0, 20).map((id) => `${id}#lecture`);
    const states = mapOf(introducedToday.map((c) => answered(c, NOW, ['easy'])));
    const scope = scopeCards(new Set(ids), content, 'ecriture');
    expect(buildCalendarQueue(input({ scope, states, content, introducedToday })).fresh).toEqual([]);
    expect(emptyQueueReason(input({ scope, states, content, introducedToday }))).toBe('quota');
    const words = scopeCards(new Set(['映', '画']), smallContent(), 'rappel');
    expect(emptyQueueReason(input({ scope: words, newPerDay: 0 }))).toBe('quota');
  });

  it('tout est déjà introduit et à jour : aucune raison particulière', () => {
    const scope = ['映#lecture'];
    const states = mapOf([answered('映#lecture', new Date(+NOW - 3 * DAY), ['easy'])]);
    expect(emptyQueueReason(input({ scope, states }))).toBeNull();
    expect(emptyQueueReason(input({ scope: [] }))).toBeNull();
  });
});

describe('ordre aléatoire des nouvelles cartes', () => {
  const seq = (values: number[]) => {
    let n = 0;
    return () => values[n++ % values.length];
  };

  it('au sein d’un même rang, le tirage décide de l’ordre', () => {
    const { ids, content } = manyKanji(4);
    const scope = ids.map((id) => `${id}#lecture`);
    const q = buildCalendarQueue(input({ scope, content, random: seq([0.9, 0.1, 0.5, 0.3]) }));
    expect(q.fresh).toEqual([ids[1], ids[3], ids[2], ids[0]].map((id) => `${id}#lecture`));
  });

  it('le tirage ne fait jamais passer un mot avant un kanji', () => {
    const scope = ['映#lecture', '画#lecture', '日#lecture', '本#lecture', '映画|えいが#lecture', '日本|にほん#lecture'];
    const states = mapOf(['映', '画', '日', '本'].map((k) => answered(`${k}#ecriture`, new Date('2026-06-01T10:00:00'), ['good'])));
    for (let t = 0; t < 20; t++) {
      const fresh = buildCalendarQueue(input({ scope, states, now: new Date('2026-06-03T10:00:00'), random: Math.random })).fresh;
      const firstWord = fresh.findIndex((c) => c.includes('|'));
      expect(fresh.slice(firstWord).every((c) => c.includes('|'))).toBe(true);
    }
  });

  it('par défaut, deux files d’une même sélection ne suivent pas toujours le même ordre', () => {
    const { ids, content } = manyKanji(20);
    const scope = ids.map((id) => `${id}#ecriture`);
    const orders = new Set<string>();
    for (let t = 0; t < 10; t++) {
      const { random: _r, ...rest } = input({ scope, content });
      const fresh = buildCalendarQueue(rest).fresh;
      expect([...fresh].sort()).toEqual([...scope].sort());
      orders.add(fresh.join(' '));
    }
    expect(orders.size).toBeGreaterThan(1);
  });
});
