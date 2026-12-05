import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shouldRemindBackup } from '../domain/backupReminder';
import { emptyCard } from '../domain/scheduler';
import { applyAnswer, type CardState } from '../domain/queue';
import type { Selection } from '../domain/types';
import { DEFAULT_SETTINGS, getDb, resetDb, type ReviewLog, type Settings } from './db';
import {
  allStates, deleteSelection, getSettings, introducedOn, lastBackupAt, listSelections,
  persistIfData, requestPersistence, reviewBounds, saveSelection, saveSettings, saveState,
} from './repo';
import { BackupFormatError, exportBackup, importBackup, markBackupDelivered, parseBackupText, validateBackup } from './backup';

const T0 = Date.UTC(2026, 5, 1, 10);
const state = (cardId: string, introducedOn: string | null = '2026-06-01'): CardState => ({
  cardId, fsrs: emptyCard(new Date(T0)), introducedOn, exposures: 1,
});
const log = (cardId: string, at = T0, studyDay = '2026-06-01'): ReviewLog => ({
  cardId, at, rating: 'good', free: false, studyDay,
});
const sel = (id: string): Selection => ({ id, name: `Sél ${id}`, kanji: ['映', '画'] });

async function seed() {
  await saveSelection(sel('a'));
  await saveState(state('映#ecriture'), log('映#ecriture'));
  await saveState(state('画#lecture'), log('画#lecture', T0 + 1000));
  await saveSettings({ ...DEFAULT_SETTINGS, newPerDay: 7, showOutline: true });
}
const snapshot = async () => ({
  selections: await listSelections(),
  states: [...(await allStates()).values()].sort((a, b) => a.cardId.localeCompare(b.cardId)),
  log: await getDb().log.orderBy('id').toArray(),
  settings: await getSettings(),
});

beforeEach(async () => {
  await resetDb();
});

describe('repo', () => {
  it('supprimer une sélection ne supprime aucun état de carte', async () => {
    await seed();
    await deleteSelection('a');
    expect(await listSelections()).toEqual([]);
    expect((await allStates()).size).toBe(2);
  });

  it('saveState écrit l’état et la ligne de journal', async () => {
    await saveState(state('映#ecriture'), log('映#ecriture'));
    expect((await allStates()).get('映#ecriture')?.exposures).toBe(1);
    expect(await getDb().log.count()).toBe(1);
  });

  it('saveState est atomique : si le journal échoue, l’état n’est pas écrit', async () => {
    // une fonction n'est pas clonable : l'écriture du journal échoue après celle de l'état
    const withFn = { ...log('x#lecture'), cardId: () => 1 } as unknown as ReviewLog;
    await expect(saveState(state('x#lecture'), withFn)).rejects.toBeTruthy();
    expect((await allStates()).size).toBe(0);
  });

  it('introducedOn renvoie les cartes introduites ce jour-là', async () => {
    await saveState(state('a#lecture', '2026-06-01'), log('a#lecture'));
    await saveState(state('b#lecture', '2026-06-02'), log('b#lecture'));
    await saveState(state('c#lecture', null), log('c#lecture'));
    expect(await introducedOn('2026-06-01')).toEqual(['a#lecture']);
    expect(await introducedOn('2026-06-03')).toEqual([]);
  });

  it('getSettings renvoie les défauts, complétés par le stockage', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ newPerDay: 20, tracingMode: 'live', leniency: 1.3, showOutline: false, compareMode: 'side' });
    await getDb().kv.put({ key: 'settings', value: { newPerDay: 5 } });
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, newPerDay: 5 });
    const s: Settings = { ...DEFAULT_SETTINGS, tracingMode: 'free', compareMode: 'over' };
    await saveSettings(s);
    expect(await getSettings()).toEqual(s);
  });

  it('reviewBounds donne la première et la dernière révision', async () => {
    expect(await reviewBounds()).toEqual({ first: null, last: null });
    await saveState(state('a#lecture'), log('a#lecture', T0 + 500));
    await saveState(state('b#lecture'), log('b#lecture', T0));
    await saveState(state('c#lecture'), log('c#lecture', T0 + 9000));
    expect(await reviewBounds()).toEqual({ first: T0, last: T0 + 9000 });
  });

  it('requestPersistence renvoie false sans API de stockage', async () => {
    expect(await requestPersistence()).toBe(false);
  });

  describe('persistIfData (à chaque démarrage, et après une restauration)', () => {
    const stubPersist = () => {
      const persist = vi.fn().mockResolvedValue(true);
      vi.stubGlobal('navigator', { storage: { persist } });
      return persist;
    };
    afterEach(() => vi.unstubAllGlobals());

    it('base vide : ne demande rien', async () => {
      const persist = stubPersist();
      expect(await persistIfData()).toBe(false);
      expect(persist).not.toHaveBeenCalled();
    });
    it('une sélection : demande le stockage persistant', async () => {
      const persist = stubPersist();
      await saveSelection(sel('a'));
      expect(await persistIfData()).toBe(true);
      expect(persist).toHaveBeenCalledTimes(1);
    });
    it('des états sans sélection (sélection supprimée, ou sauvegarde restaurée) : demande aussi', async () => {
      const persist = stubPersist();
      await saveState(state('映#ecriture'), log('映#ecriture'));
      await persistIfData();
      expect(persist).toHaveBeenCalledTimes(1);
    });
    it('redemande à chaque appel : un refus passé ne bloque pas les démarrages suivants', async () => {
      const persist = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      vi.stubGlobal('navigator', { storage: { persist } });
      await saveSelection(sel('a'));
      expect(await persistIfData()).toBe(false);
      expect(await persistIfData()).toBe(true);
      expect(persist).toHaveBeenCalledTimes(2);
    });
    it('après une restauration sur une base vide : demande', async () => {
      await seed();
      const raw = JSON.parse(JSON.stringify(await exportBackup()));
      await resetDb();
      const persist = stubPersist();
      await importBackup(raw);
      await persistIfData();
      expect(persist).toHaveBeenCalledTimes(1);
    });
  });
});

describe('sauvegarde', () => {
  it('aller-retour : export, base vidée, import : données identiques', async () => {
    await seed();
    const before = await snapshot();
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    expect(backup.app).toBe('app-kanji');
    expect(backup.formatVersion).toBe(1);
    await resetDb();
    expect((await allStates()).size).toBe(0);
    await importBackup(backup);
    const after = await snapshot();
    const ser = (x: unknown) => JSON.parse(JSON.stringify(x));
    expect(ser(after.selections)).toEqual(ser(before.selections));
    expect(ser(after.states)).toEqual(ser(before.states));
    expect(ser(after.log.map(({ id: _id, ...l }) => l))).toEqual(ser(before.log.map(({ id: _id, ...l }) => l)));
    expect(after.settings).toEqual(before.settings);
  });

  it('restaurer puis répondre à une carte restaurée (déjà répondue) : même calendrier qu’avant la sauvegarde', async () => {
    // Carte répondue deux fois au calendrier, enregistrée comme le fait la séance.
    const t1 = new Date(T0);
    const s1 = applyAnswer(undefined, '映#lecture', 'good', t1);
    const t2 = new Date(+t1 + 10 * 60_000);
    const s2 = applyAnswer(s1, '映#lecture', 'hard', t2);
    await saveState(s2, { cardId: '映#lecture', at: +t2, rating: 'hard', free: false, studyDay: '2026-06-01' });
    const native = (await allStates()).get('映#lecture')!;

    // Aller-retour par le texte du fichier (dates relues en chaînes), sur une base vidée.
    const text = JSON.stringify(await exportBackup());
    await resetDb();
    await importBackup(parseBackupText(text));
    const restored = (await allStates()).get('映#lecture')!;
    expect(typeof restored.fsrs.due).toBe('string');

    // Réponse suivante, plusieurs jours plus tard, comme en séance : même résultat qu'avec l'état natif.
    const t3 = new Date(+t2 + 3 * 86_400_000);
    for (const rating of ['again', 'hard', 'good', 'easy'] as const) {
      const fromNative = applyAnswer(native, '映#lecture', rating, t3);
      const fromRestored = applyAnswer(restored, '映#lecture', rating, t3);
      expect(JSON.parse(JSON.stringify(fromRestored)), rating).toEqual(JSON.parse(JSON.stringify(fromNative)));
    }
    // Et la réponse s'enregistre : l'état restauré reste utilisable en base.
    const next = applyAnswer(restored, '映#lecture', 'good', t3);
    await saveState(next, { cardId: '映#lecture', at: +t3, rating: 'good', free: false, studyDay: '2026-06-04' });
    const saved = (await allStates()).get('映#lecture')!;
    expect(saved.exposures).toBe(3);
    expect(saved.introducedOn).toBe(s1.introducedOn);
    expect(+new Date(saved.fsrs.due)).toBeGreaterThan(+t3);
    expect(await getDb().log.count()).toBe(2);
  });

  it("exportBackup n'enregistre pas la date de sauvegarde ; markBackupDelivered le fait", async () => {
    expect(await lastBackupAt()).toBeNull();
    await exportBackup();
    expect(await lastBackupAt()).toBeNull();
    await markBackupDelivered(new Date(Date.UTC(2026, 5, 2)));
    expect(await lastBackupAt()).toBe(Date.UTC(2026, 5, 2));
  });

  it("validateBackup renvoie le contenu normalisé ou refuse, sans rien écrire", async () => {
    const b = await valid();
    expect(validateBackup(JSON.parse(JSON.stringify(b))).selections).toHaveLength(b.selections.length);
    expect(() => validateBackup({ bonjour: 1 })).toThrowError(expect.objectContaining({ reason: 'pas-une-sauvegarde' }));
    expect(await listSelections()).toEqual([]);
    expect(await lastBackupAt()).toBeNull();
  });

  it('un import réussi date la dernière sauvegarde de exportedAt, ou de maintenant si illisible ou future', async () => {
    const b = await valid();
    const now = new Date(Date.UTC(2026, 6, 1));
    await importBackup({ ...b, exportedAt: '2026-06-10T00:00:00.000Z' }, now);
    expect(await lastBackupAt()).toBe(Date.UTC(2026, 5, 10));
    await importBackup({ ...b, exportedAt: '2027-01-01T00:00:00.000Z' }, now);
    expect(await lastBackupAt()).toBe(now.getTime());
    await importBackup({ ...b, exportedAt: 'nimporte quoi' }, now);
    expect(await lastBackupAt()).toBe(now.getTime());
  });

  it('restauration sur base vide : pas de rappel juste après', async () => {
    const b = await valid();
    await importBackup(b);
    const { first, last } = await reviewBounds();
    expect(shouldRemindBackup({ lastBackupAt: await lastBackupAt(), firstReviewAt: first, lastReviewAt: last, now: Date.now() })).toBe(false);
  });

  it('échec pendant la transaction d’import : ecriture-impossible, base intacte', async () => {
    const b = await valid();
    await seed();
    const before = await snapshot();
    const spy = vi.spyOn(getDb().log, 'bulkAdd').mockRejectedValue(new Error('disque plein'));
    try {
      const err = await importBackup(b).then(() => null, (e: unknown) => e);
      expect(err).toBeInstanceOf(BackupFormatError);
      expect((err as BackupFormatError).reason).toBe('ecriture-impossible');
    } finally {
      spy.mockRestore();
    }
    expect(await snapshot()).toEqual(before);
  });

  it('les champs inconnus (dont id des lignes de journal) ne sont pas recopiés', async () => {
    const b = await valid();
    b.log = b.log.map((l: object) => ({ ...l, id: 1, extra: 'x' }));
    b.selections = b.selections.map((x: object) => ({ ...x, extra: 'x' }));
    await importBackup(b);
    const rows = await getDb().log.toArray();
    expect(rows.map((r) => r.id)).toEqual([1, 2]);
    expect(rows.every((r) => !('extra' in r))).toBe(true);
    expect((await listSelections())[0]).not.toHaveProperty('extra');
  });

  const expectRejected = async (raw: unknown, reason: BackupFormatError['reason']) => {
    await seed();
    const before = await snapshot();
    const err = await importBackup(raw).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(BackupFormatError);
    expect((err as BackupFormatError).reason).toBe(reason);
    expect(await snapshot()).toEqual(before);
  };
  const valid = async () => {
    await seed();
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    await resetDb();
    return b;
  };

  it('autre app : pas-une-sauvegarde, données intactes', async () => {
    await expectRejected({ app: 'autre' }, 'pas-une-sauvegarde');
  });

  it('entrées qui ne sont pas des objets : pas-une-sauvegarde', async () => {
    for (const raw of [null, undefined, 'texte', 42, [], true]) await expectRejected(raw, 'pas-une-sauvegarde');
  });

  it('version de format supérieure : version-trop-recente, données intactes', async () => {
    await expectRejected({ app: 'app-kanji', formatVersion: 2, selections: [], states: [], log: [], settings: {} }, 'version-trop-recente');
  });

  it('states non-tableau : fichier-abime, données intactes', async () => {
    await expectRejected({ app: 'app-kanji', formatVersion: 1, selections: [], states: {}, log: [], settings: {} }, 'fichier-abime');
  });

  it('objet partiel ou formatVersion absente : fichier-abime', async () => {
    await expectRejected({ app: 'app-kanji' }, 'fichier-abime');
    await expectRejected({ app: 'app-kanji', formatVersion: 'x', selections: [], states: [], log: [], settings: {} }, 'fichier-abime');
  });

  it('JSON tronqué : fichier-abime, données intactes', async () => {
    await seed();
    const before = await snapshot();
    const text = JSON.stringify(await exportBackup());
    expect(() => parseBackupText(text.slice(0, text.length - 20))).toThrow(BackupFormatError);
    expect.assertions(4);
    expect(() => parseBackupText(text.slice(0, 30))).toThrow(expect.objectContaining({ reason: 'fichier-abime' }));
    expect(parseBackupText(text)).toEqual(JSON.parse(text));
    expect(await snapshot()).toEqual(before);
  });

  it('éléments mal formés : fichier-abime, données intactes', async () => {
    const b = await valid();
    await expectRejected({ ...b, selections: [{ id: 'a', name: 3, kanji: [] }] }, 'fichier-abime');
    await expectRejected({ ...b, selections: [{ id: 'a', name: 'n', kanji: [1] }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [{ cardId: 'a#lecture' }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [null] }, 'fichier-abime');
    await expectRejected({ ...b, log: [{ cardId: 'a', at: 'x', rating: 'good', free: false, studyDay: 'd' }] }, 'fichier-abime');
    await expectRejected({ ...b, log: [{ cardId: 'a', at: 1, rating: 'nul', free: false, studyDay: 'd' }] }, 'fichier-abime');
    await expectRejected({ ...b, settings: 'x' }, 'fichier-abime');
    const s0 = b.states[0];
    await expectRejected({ ...b, states: [{ ...s0, fsrs: { due: s0.fsrs.due } }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [{ ...s0, fsrs: { ...s0.fsrs, stability: 'x' } }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [{ ...s0, fsrs: { ...s0.fsrs, state: 9 } }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [{ ...s0, fsrs: { ...s0.fsrs, last_review: 'zz' } }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [{ ...s0, exposures: -1 }] }, 'fichier-abime');
    await expectRejected({ ...b, states: [s0, s0] }, 'fichier-abime');
    await expectRejected({ ...b, selections: [b.selections[0], b.selections[0]] }, 'fichier-abime');
  });

  it('un état pour une carte inconnue du contenu est restauré tel quel', async () => {
    const b = await valid();
    const odd = JSON.parse(JSON.stringify(state('inconnu|いない#lecture', '2026-05-01')));
    b.states.push(odd);
    await importBackup(b);
    const got = (await allStates()).get('inconnu|いない#lecture');
    expect(JSON.parse(JSON.stringify(got))).toEqual(odd);
  });

  it('réglages manquants ou inconnus ramenés aux défauts, sans erreur', async () => {
    const b = await valid();
    await importBackup({ ...b, settings: { newPerDay: 3, zzz: 1, leniency: 'x' } });
    expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, newPerDay: 3 });
    await importBackup({ ...b, settings: { newPerDay: -1, leniency: 0, tracingMode: 'zzz' } });
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    for (const newPerDay of [-1, 1e9, 1.5]) await getDb().kv.put({ key: 'settings', value: { newPerDay } }), expect((await getSettings()).newPerDay).toBe(20);
    for (const leniency of [0, -1, 4]) await getDb().kv.put({ key: 'settings', value: { leniency } }), expect((await getSettings()).leniency).toBe(1.3);
    await importBackup({ ...b, settings: undefined });
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('l’import remplace tout, sans fusion', async () => {
    const b = await valid();
    await saveSelection(sel('zzz'));
    await saveState(state('autre#lecture'), log('autre#lecture'));
    await importBackup(b);
    expect((await listSelections()).map((s) => s.id)).toEqual(['a']);
    expect((await allStates()).has('autre#lecture')).toBe(false);
    expect(await getDb().log.count()).toBe(2);
  });
});
