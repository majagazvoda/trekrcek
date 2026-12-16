import { useState } from 'react';
import { usePeriodStore } from '../stores/periodStore';
import { getLastBackup, isBackupDue, saveBackup, snoozeBackupReminder } from '../services/backup';

/** Reminder on the home screen to save a backup after new data or every 30 days. */
export default function BackupBanner() {
  const periodCount = usePeriodStore((s) => s.periods.length);
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  if (hidden || (!done && !isBackupDue(periodCount))) return null;

  if (done) {
    return (
      <div className="backup-banner is-done" role="status">
        <div className="backup-title">Backup saved</div>
        <p className="backup-text">Keep that file somewhere safe, like Google Drive. You can restore it any time in Settings.</p>
        <button className="backup-later" onClick={() => setHidden(true)}>OK</button>
      </div>
    );
  }

  const neverBackedUp = getLastBackup() === null;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await saveBackup(periodCount);
      if (result !== 'cancelled') setDone(true);
    } finally {
      setSaving(false);
    }
  };

  const handleLater = () => {
    snoozeBackupReminder();
    setHidden(true);
  };

  return (
    <div className="backup-banner" role="region" aria-label="Backup reminder">
      <div className="backup-title">Save a backup</div>
      <p className="backup-text">
        {neverBackedUp
          ? 'Your data lives only on this phone. Save a copy to Google Drive so you never lose it.'
          : 'Your data changed since the last backup. Save a fresh copy to Google Drive.'}
      </p>
      <div className="backup-actions">
        <button className="backup-save" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save backup'}
        </button>
        <button className="backup-later" onClick={handleLater}>Later</button>
      </div>
    </div>
  );
}
