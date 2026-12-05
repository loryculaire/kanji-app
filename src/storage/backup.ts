import type { CardState } from '../domain/queue';
import type { Selection } from '../domain/types';
import { getDb, type ReviewLog, type Settings } from './db';
import { LAST_BACKUP_KEY, SETTINGS_KEY, normalizeSettings } from './repo';

export const BACKUP_APP = 'app-kanji';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFile {
  app: 'app-kanji';
  formatVersion: 1;
  exportedAt: string;
  selections: Selection[];
  states: CardState[];
  log: ReviewLog[];
  settings: Settings;
}

export type BackupFailure = 'pas-une-sauvegarde' | 'version-trop-recente' | 'fichier-abime';

export class BackupFormatError extends Error {
  constructor(public reason: BackupFailure) {
    super(reason);
    this.name = 'BackupFormatError';
  }
}

/** Lit le texte d'un fichier choisi ; une erreur de syntaxe devient 'fichier-abime'. */
export function parseBackupText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new BackupFormatError('fichier-abime');
  }
}

export async function exportBackup(): Promise<BackupFile> {
  const db = getDb();
  const now = new Date();
  const backup = await db.transaction('rw', db.selections, db.states, db.log, db.kv, async () => {
    const [selections, states, log, settings] = await Promise.all([
      db.selections.toArray(),
      db.states.toArray(),
      db.log.orderBy('id').toArray(),
      db.kv.get(SETTINGS_KEY),
    ]);
    await db.kv.put({ key: LAST_BACKUP_KEY, value: now.getTime() });
    const file: BackupFile = {
      app: BACKUP_APP,
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: now.toISOString(),
      selections,
      states,
      log: log.map(({ id: _id, ...line }) => line),
      settings: normalizeSettings(settings?.value),
    };
    return file;
  });
  return backup;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const RATINGS = ['again', 'hard', 'good', 'easy'];

function validDate(v: unknown): boolean {
  return (v instanceof Date || isString(v) || isNumber(v)) && !Number.isNaN(+new Date(v));
}

function isSelection(v: unknown): v is Selection {
  return isObject(v) && isString(v.id) && isString(v.name) && Array.isArray(v.kanji) && v.kanji.every(isString);
}
function isState(v: unknown): v is CardState {
  return (
    isObject(v) &&
    isString(v.cardId) &&
    (v.introducedOn === null || isString(v.introducedOn)) &&
    isNumber(v.exposures) &&
    isObject(v.fsrs) &&
    validDate(v.fsrs.due)
  );
}
function isLogLine(v: unknown): v is ReviewLog {
  return (
    isObject(v) &&
    isString(v.cardId) &&
    isNumber(v.at) &&
    (v.rating === null || (isString(v.rating) && RATINGS.includes(v.rating))) &&
    typeof v.free === 'boolean' &&
    isString(v.studyDay)
  );
}

/** Valide tout, sans rien écrire. */
function validate(raw: unknown): BackupFile {
  if (!isObject(raw) || raw.app !== BACKUP_APP) throw new BackupFormatError('pas-une-sauvegarde');
  const version = raw.formatVersion;
  if (!isNumber(version) || !Number.isInteger(version) || version < 1) throw new BackupFormatError('fichier-abime');
  if (version > BACKUP_FORMAT_VERSION) throw new BackupFormatError('version-trop-recente');
  const { selections, states, log } = raw;
  if (
    !Array.isArray(selections) || !selections.every(isSelection) ||
    !Array.isArray(states) || !states.every(isState) ||
    !Array.isArray(log) || !log.every(isLogLine) ||
    (raw.settings !== undefined && !isObject(raw.settings))
  ) {
    throw new BackupFormatError('fichier-abime');
  }
  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: isString(raw.exportedAt) ? raw.exportedAt : '',
    selections,
    states,
    log,
    settings: normalizeSettings(raw.settings),
  };
}

/** Remplace toutes les données par celles du fichier, en une seule transaction. */
export async function importBackup(raw: unknown): Promise<void> {
  const b = validate(raw);
  const db = getDb();
  await db.transaction('rw', db.selections, db.states, db.log, db.kv, async () => {
    await Promise.all([db.selections.clear(), db.states.clear(), db.log.clear()]);
    await db.selections.bulkPut(b.selections);
    await db.states.bulkPut(b.states);
    await db.log.bulkAdd(b.log.map((line) => ({ ...line })));
    await db.kv.put({ key: SETTINGS_KEY, value: b.settings });
  });
}
