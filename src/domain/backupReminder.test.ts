import { describe, expect, it } from 'vitest';
import { shouldRemindBackup } from './backupReminder';

const DAY = 86_400_000;
const now = Date.UTC(2026, 5, 30, 12);
const ago = (d: number) => now - d * DAY;

describe('shouldRemindBackup', () => {
  it('jamais sauvegardé, première révision il y a 15 j : rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: null, firstReviewAt: ago(15), lastReviewAt: ago(1), now })).toBe(true);
  });
  it('jamais sauvegardé, première révision il y a 3 j : pas de rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: null, firstReviewAt: ago(3), lastReviewAt: ago(1), now })).toBe(false);
  });
  it('sauvegardé il y a 20 j avec révision depuis : rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: ago(20), firstReviewAt: ago(40), lastReviewAt: ago(2), now })).toBe(true);
  });
  it('sauvegardé il y a 20 j sans révision depuis : pas de rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: ago(20), firstReviewAt: ago(40), lastReviewAt: ago(25), now })).toBe(false);
  });
  it('sauvegardé il y a 5 j avec révision depuis : pas de rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: ago(5), firstReviewAt: ago(40), lastReviewAt: ago(1), now })).toBe(false);
  });
  it('aucune révision : jamais de rappel', () => {
    expect(shouldRemindBackup({ lastBackupAt: null, firstReviewAt: null, lastReviewAt: null, now })).toBe(false);
    expect(shouldRemindBackup({ lastBackupAt: ago(30), firstReviewAt: null, lastReviewAt: null, now })).toBe(false);
  });
});
