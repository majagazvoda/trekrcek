import { exportData } from './importExport';

const LAST_BACKUP_KEY = 'trekrcek-last-backup';
const BACKUP_COUNT_KEY = 'trekrcek-backup-period-count';
const SNOOZE_KEY = 'trekrcek-backup-snooze-until';

const BACKUP_EVERY_DAYS = 30;
const SNOOZE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: nothing to remember
  }
}

/* ---------- Persistent storage ---------- */

/**
 * Ask the browser to keep this app's data and not delete it on its own
 * (for example when the phone runs low on space). Chrome on Android grants
 * this silently for installed apps. Returns true when storage is protected.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function isStoragePersistent(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

/* ---------- Backups ---------- */

export function getLastBackup(): Date | null {
  const value = read(LAST_BACKUP_KEY);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function markBackedUp(periodCount: number): void {
  write(LAST_BACKUP_KEY, new Date().toISOString());
  write(BACKUP_COUNT_KEY, String(periodCount));
  write(SNOOZE_KEY, '');
}

/**
 * A backup is due when there is data and either nothing has been saved yet,
 * periods were added or removed since the last backup, or it is older than
 * 30 days. "Later" hides the reminder for 3 days.
 */
export function isBackupDue(periodCount: number): boolean {
  if (periodCount === 0) return false;

  const snoozeUntil = Number(read(SNOOZE_KEY) || 0);
  if (snoozeUntil && Date.now() < snoozeUntil) return false;

  const last = getLastBackup();
  if (!last) return true;
  if (String(periodCount) !== read(BACKUP_COUNT_KEY)) return true;
  return Date.now() - last.getTime() > BACKUP_EVERY_DAYS * DAY_MS;
}

export function snoozeBackupReminder(): void {
  write(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * DAY_MS));
}

export type BackupResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Save a backup file. On phones this opens the share sheet, so the file can
 * go straight to Google Drive, Gmail or a chat. Elsewhere it downloads the file.
 */
export async function saveBackup(periodCount: number): Promise<BackupResult> {
  const json = await exportData();
  const filename = `trekrcek-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([json], filename, { type: 'application/json' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Trekrček backup',
        text: 'My Trekrček backup. Keep this file to restore my data.',
      });
      markBackedUp(periodCount);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Sharing failed for another reason: fall back to a download
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  markBackedUp(periodCount);
  return 'downloaded';
}
