import { useEffect, useState } from 'react';
import { isStoragePersistent } from '../services/backup';
import { DRIVE_SYNC_AVAILABLE } from '../services/driveConfig';
import { useSyncStore } from '../services/syncService';

/** "Keep your data safe": how storage works, and what to do and avoid. */
export default function DataSafety() {
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const driveOn = useSyncStore((s) => s.connected);

  useEffect(() => {
    isStoragePersistent().then(setPersistent);
  }, []);

  return (
    <div className="data-safety">
      <p className="data-safety-intro">
        Your data is saved <strong>only on this device</strong>, inside the browser. It is never uploaded,
        so nobody else can see it. On its own there is <strong>no copy anywhere else</strong>: if the browser
        deletes it, it is gone unless you have a backup.
      </p>

      {persistent !== null && (
        <div className={`data-safety-status ${persistent ? 'is-ok' : 'is-warn'}`}>
          {persistent
            ? 'Protected: this browser has promised not to delete your data on its own.'
            : 'Not protected yet: the browser may delete data when space runs low. Open Trekrček from its home-screen icon and save backups regularly.'}
        </div>
      )}

      <div className="data-safety-list is-do">
        <div className="data-safety-heading">Do</div>
        <ul>
          {driveOn ? (
            <>
              <li><strong>Google Drive backup is on.</strong> Every change is copied to your Drive. If this device ever loses its data, or you get a new phone, open Trekrček and tap <strong>Restore from Google Drive</strong>.</li>
              <li>When the app shows <strong>Tap to back up to Google Drive</strong>, tap it. Google asks for your OK from time to time.</li>
              <li>Open Trekrček from its <strong>home-screen icon</strong>.</li>
              <li>You can use Trekrček on your phone and computer: connect Google Drive on both and they stay in sync.</li>
            </>
          ) : (
            <>
              {DRIVE_SYNC_AVAILABLE && (
                <li>Turn on <strong>Google Drive backup</strong> (top of Settings). Every change is then copied to your own Drive, and if this device ever loses its data, tap <strong>Restore from Google Drive</strong>.</li>
              )}
              <li>Open Trekrček from its <strong>home-screen icon</strong>.</li>
              <li><strong>Save a backup</strong> after you log a period, or at least once a month, and keep it in Google Drive or your email.</li>
              <li>Before you change or reset your phone, save a backup, then use <strong>Restore from backup</strong> on the new phone.</li>
              <li>Log periods on <strong>one device</strong>. Without Google Drive backup, phone and computer don’t sync.</li>
            </>
          )}
        </ul>
      </div>

      <div className="data-safety-list is-dont">
        <div className="data-safety-heading">Don’t</div>
        <ul>
          <li>Don’t clear Chrome’s <strong>browsing data</strong>, <strong>cookies and site data</strong> or this site’s storage. That erases Trekrček on this device{driveOn ? ' (you can restore it from Google Drive)' : ''}.</li>
          <li>Don’t use <strong>phone cleaner or booster apps</strong> on Chrome.</li>
          {driveOn && <li>Don’t delete the file <strong>trekrcek-backup.json</strong> in your Google Drive.</li>}
          <li>Don’t <strong>uninstall</strong> Trekrček or Chrome {driveOn ? 'unless the app says it is backed up to Google Drive' : 'without a fresh backup'}.</li>
          <li>Don’t log periods in an <strong>incognito</strong> tab. Nothing is saved there.</li>
        </ul>
      </div>
    </div>
  );
}
