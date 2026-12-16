import { create } from 'zustand';
import { db } from '../db';
import { getCachedToken, requestToken, disconnect as revokeToken } from './googleAuth';
import { findBackupFile, readFile, createFile, updateFile, DriveApiError } from './googleDrive';
import { mergePeriods, samePeriods, type SyncPeriod } from './syncMerge';

type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

interface SyncState {
  /** The user has linked Google Drive on this device */
  connected: boolean;
  /** Linked, but Google needs a tap to give a fresh permission */
  needsAuth: boolean;
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
}

export const useSyncStore = create<SyncState>(() => ({
  connected: false,
  needsAuth: false,
  status: 'idle',
  lastSyncedAt: null,
  error: null,
}));

const set = (patch: Partial<SyncState>) => useSyncStore.setState(patch);

const LINKED_KEY = 'trekrcek-drive-linked';
const BASE_KEY = 'syncBase';
const LAST_SYNC_KEY = 'lastSyncedAt';

function setLinked(linked: boolean): void {
  try {
    if (linked) localStorage.setItem(LINKED_KEY, '1');
    else localStorage.removeItem(LINKED_KEY);
  } catch {
    // ignore
  }
}

function isLinked(): boolean {
  try {
    return localStorage.getItem(LINKED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Called after a sync changed the data on this device, so the UI can reload. */
let onLocalDataChanged: () => Promise<void> | void = () => {};
export function setOnLocalDataChanged(fn: () => Promise<void> | void): void {
  onLocalDataChanged = fn;
}

let driveFileId: string | null = null;
let syncInProgress: Promise<void> | null = null;

async function readLocal(): Promise<SyncPeriod[]> {
  const rows = await db.periods.toArray();
  return rows.map((p) => ({ startDate: p.startDate, endDate: p.endDate ?? null }));
}

async function readBase(): Promise<SyncPeriod[] | null> {
  const meta = await db.meta.get(BASE_KEY);
  if (!meta?.value) return null;
  try {
    const parsed = JSON.parse(meta.value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function serialize(periods: SyncPeriod[]): string {
  return JSON.stringify(
    { version: 1, app: 'Trekrček', exportedAt: new Date().toISOString(), periods },
    null,
    2,
  );
}

/** Read Drive, merge with this device, and write the result to both sides. */
async function runSync(token: string): Promise<void> {
  set({ status: 'syncing', error: null });

  try {
    if (!driveFileId) driveFileId = await findBackupFile(token);

    let remote: SyncPeriod[] = [];
    if (driveFileId) {
      const content = await readFile(driveFileId, token);
      try {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed?.periods)) remote = parsed.periods;
      } catch {
        // Unreadable file in Drive: treat as empty, it gets rewritten below
      }
    }

    const local = await readLocal();
    const base = await readBase();
    const merged = mergePeriods(base, local, remote);
    const now = new Date().toISOString();

    // 1. Upload first, so Drive always has the merged data before we touch this device
    if (!driveFileId || !samePeriods(merged, remote)) {
      const json = serialize(merged);
      if (driveFileId) await updateFile(driveFileId, json, token);
      else driveFileId = await createFile(json, token);
    }

    // 2. Update this device if Drive brought anything new
    const localChanged = !samePeriods(merged, local);
    await db.transaction('rw', db.periods, db.meta, async () => {
      if (localChanged) {
        await db.periods.clear();
        if (merged.length > 0) await db.periods.bulkAdd(merged.map((p) => ({ ...p })));
      }
      await db.meta.put({ key: BASE_KEY, value: JSON.stringify(merged) });
      await db.meta.put({ key: LAST_SYNC_KEY, value: now });
    });

    set({ status: 'success', lastSyncedAt: now, needsAuth: false });
    if (localChanged) await onLocalDataChanged();
  } catch (err) {
    if (err instanceof DriveApiError && (err.status === 401 || err.status === 403)) {
      // Permission expired or was withdrawn: ask for a tap
      driveFileId = null;
      set({ status: 'idle', needsAuth: true });
      return;
    }
    if (err instanceof DriveApiError && err.status === 404) driveFileId = null;
    set({ status: 'error', error: err instanceof Error ? err.message : 'Sync failed' });
  }
}

function syncWith(token: string): Promise<void> {
  if (!syncInProgress) {
    syncInProgress = runSync(token).finally(() => {
      syncInProgress = null;
    });
  }
  return syncInProgress;
}

/** Sync in the background if we still have a valid permission; otherwise ask for a tap. */
async function syncIfAuthorized(): Promise<void> {
  if (!useSyncStore.getState().connected) return;
  const token = getCachedToken();
  if (!token) {
    set({ needsAuth: true });
    return;
  }
  await syncWith(token);
}

/** On app start: restore linked state and sync if possible. */
export async function initSync(): Promise<void> {
  const meta = await db.meta.get(LAST_SYNC_KEY);
  set({ connected: isLinked(), lastSyncedAt: meta?.value ?? null });
  await syncIfAuthorized();
}

/**
 * Connect Google Drive or refresh the permission, then sync.
 * Must be called from a tap (Google opens a small window).
 */
export async function connectAndSync(): Promise<void> {
  const firstTime = !useSyncStore.getState().connected;
  const token = await requestToken(firstTime ? 'consent' : '');
  setLinked(true);
  set({ connected: true, needsAuth: false });
  await syncWith(token);
}

/** "Sync now": uses the current permission, or asks for a fresh one. Call from a tap. */
export async function syncNow(): Promise<void> {
  const token = getCachedToken();
  if (token) {
    await syncWith(token);
    return;
  }
  await connectAndSync();
}

let uploadTimer: ReturnType<typeof setTimeout> | null = null;

/** Call after every data change. Syncs a moment later, in the background. */
export function uploadAfterMutation(): void {
  if (!useSyncStore.getState().connected) return;
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => {
    void syncIfAuthorized();
  }, 1500);
}

/** Forget the merge base, so the next sync keeps everything from both sides. */
export async function resetSyncBase(): Promise<void> {
  await db.meta.delete(BASE_KEY);
}

export async function disconnectDrive(): Promise<void> {
  revokeToken();
  setLinked(false);
  driveFileId = null;
  await db.meta.delete(BASE_KEY);
  set({ connected: false, needsAuth: false, status: 'idle', error: null });
}
