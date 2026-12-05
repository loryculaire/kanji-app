const DAY_MS = 86_400_000;
export const BACKUP_REMINDER_DELAY_MS = 14 * DAY_MS;

export interface ReminderInput {
  lastBackupAt: number | null;
  firstReviewAt: number | null;
  lastReviewAt: number | null;
  now: number;
}

/** Rappel de sauvegarde : jamais sans révision ; sinon au bout de 14 jours (de première révision ou de sauvegarde). */
export function shouldRemindBackup(i: ReminderInput): boolean {
  if (i.firstReviewAt === null || i.lastReviewAt === null) return false;
  if (i.lastBackupAt === null) return i.now - i.firstReviewAt > BACKUP_REMINDER_DELAY_MS;
  return i.now - i.lastBackupAt > BACKUP_REMINDER_DELAY_MS && i.lastReviewAt > i.lastBackupAt;
}
