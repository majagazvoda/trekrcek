import { useState } from 'react';
import { usePeriodStore } from '../stores/periodStore';
import { useSyncStore, connectAndSync, syncNow } from '../services/syncService';
import { DRIVE_SYNC_AVAILABLE } from '../services/driveConfig';
import { formatRelativeTime } from '../utils';
import BackupBanner from './BackupBanner';

const SNOOZE_KEY = 'trekrcek-drive-snooze-until';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

function isSnoozed(): boolean {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE_KEY) || 0);
  } catch {
    return false;
  }
}

function snooze(): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
  } catch {
    // ignore
  }
}

export function authErrorText(err: unknown): string {
  const msg = err instanceof Error ? err.message : '';
  if (msg === 'gis_not_loaded') return 'Google sign-in did not load. Check your internet connection and try again.';
  if (msg === 'popup_closed' || msg === 'popup_failed_to_open') return 'The Google window was closed before you finished. Try again.';
  if (msg === 'auth_in_progress') return '';
  return `Could not connect to Google Drive${msg ? ` (${msg})` : ''}. Try again.`;
}

/** Home screen: Google Drive backup status, or the manual backup reminder if Drive is not set up. */
export default function DriveSyncCard() {
  const periodCount = usePeriodStore((s) => s.periods.length);
  const { connected, needsAuth, status, lastSyncedAt } = useSyncStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [hidden, setHidden] = useState(false);

  if (!DRIVE_SYNC_AVAILABLE) return <BackupBanner />;
  if (hidden) return null;

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (err) {
      setMessage(authErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  // Not linked yet: invite to turn on automatic backup
  if (!connected) {
    if (periodCount === 0 || isSnoozed()) return null;
    return (
      <div className="backup-banner" role="region" aria-label="Google Drive backup">
        <div className="backup-title">Turn on Google Drive backup</div>
        <p className="backup-text">
          Every change is copied to your own Google Drive automatically, so you never lose your data again.
        </p>
        {message && <p className="backup-error">{message}</p>}
        <div className="backup-actions">
          <button className="backup-save" onClick={() => run(connectAndSync)} disabled={busy}>
            {busy ? 'Connecting…' : 'Connect Google Drive'}
          </button>
          <button className="backup-later" onClick={() => { snooze(); setHidden(true); }}>Later</button>
        </div>
      </div>
    );
  }

  // Linked, but Google needs a fresh OK (about once an hour)
  if (needsAuth || status === 'error') {
    return (
      <div className="backup-banner is-warn" role="region" aria-label="Google Drive backup">
        <div className="backup-title">{status === 'error' ? 'Could not reach Google Drive' : 'Tap to back up to Google Drive'}</div>
        <p className="backup-text">
          {status === 'error'
            ? 'Your data is safe on this phone. Check your internet connection and try again.'
            : 'Google asks for your OK from time to time. Your data is safe on this phone in the meantime.'}
        </p>
        {message && <p className="backup-error">{message}</p>}
        <div className="backup-actions">
          <button className="backup-save" onClick={() => run(syncNow)} disabled={busy}>
            {busy ? 'Backing up…' : 'Back up now'}
          </button>
        </div>
      </div>
    );
  }

  // All good: a quiet status line
  return (
    <div className="drive-status" role="status">
      {status === 'syncing'
        ? 'Backing up to Google Drive…'
        : `✓ Backed up to Google Drive${lastSyncedAt ? ` · ${formatRelativeTime(lastSyncedAt)}` : ''}`}
    </div>
  );
}
