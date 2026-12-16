import { useEffect, useState } from 'react';
import { isStoragePersistent } from '../services/backup';

/** "Keep your data safe": how storage works, and what to do and avoid. */
export default function DataSafety() {
  const [persistent, setPersistent] = useState<boolean | null>(null);

  useEffect(() => {
    isStoragePersistent().then(setPersistent);
  }, []);

  return (
    <div className="data-safety">
      <p className="data-safety-intro">
        Your data is saved <strong>only on this device</strong>, inside the browser. It is never uploaded,
        so nobody else can see it. But there is also <strong>no automatic copy</strong>: if the browser
        deletes it, it is gone unless you saved a backup.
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
          <li>Open Trekrček from its <strong>home-screen icon</strong>.</li>
          <li><strong>Save a backup</strong> after you log a period, or at least once a month, and keep it in Google Drive or your email.</li>
          <li>Before you change or reset your phone, save a backup, then use <strong>Restore from backup</strong> on the new phone.</li>
          <li>Log periods on <strong>one device</strong>. Phone and computer don’t sync, so move a backup between them if you switch.</li>
        </ul>
      </div>

      <div className="data-safety-list is-dont">
        <div className="data-safety-heading">Don’t</div>
        <ul>
          <li>Don’t clear Chrome’s <strong>browsing data</strong>, <strong>cookies and site data</strong> or this site’s storage. That erases Trekrček too.</li>
          <li>Don’t use <strong>phone cleaner or booster apps</strong> on Chrome.</li>
          <li>Don’t <strong>uninstall</strong> Trekrček or Chrome without a fresh backup.</li>
          <li>Don’t log periods in an <strong>incognito</strong> tab. Nothing is saved there.</li>
        </ul>
      </div>
    </div>
  );
}
