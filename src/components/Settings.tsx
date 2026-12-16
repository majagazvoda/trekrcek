import { useState, useRef } from 'react';
import { importData, clearAllData } from '../services/importExport';
import { saveBackup, getLastBackup } from '../services/backup';
import DataSafety from './DataSafety';
import { usePeriodStore } from '../stores/periodStore';
import { useSyncStore, syncNow, connectAndSync, disconnectDrive, uploadAfterMutation } from '../services/syncService';
import { DRIVE_SYNC_AVAILABLE } from '../services/driveConfig';
import { authErrorText } from './DriveSyncCard';
import { useI18n } from '../i18n/context';
import { formatRelativeTime } from '../utils';
import PrivacyPolicy from './PrivacyPolicy';

interface Props {
  onClose: () => void;
}

export default function Settings({ onClose }: Props) {
  const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const loadPeriods = usePeriodStore((s) => s.loadPeriods);
  const periodCount = usePeriodStore((s) => s.periods.length);
  const [lastBackup, setLastBackup] = useState<Date | null>(() => getLastBackup());
  const { t } = useI18n();
  const { status, lastSyncedAt, error, connected, needsAuth } = useSyncStore();

  const handleExport = async () => {
    try {
      const result = await saveBackup(periodCount);
      if (result === 'cancelled') return;
      setLastBackup(getLastBackup());
      setMessage('Backup saved. Keep the file somewhere safe, like Google Drive.');
    } catch (err) {
      setMessage(t('settings.export_failed', { error: err instanceof Error ? err.message : 'Unknown error' }));
    }
  };

  const handleImport = () => {
    fileRef.current?.click();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await importData(text);
      await loadPeriods();
      uploadAfterMutation();
      setMessage(t('settings.imported', { count }));
    } catch (err) {
      setMessage(t('settings.import_failed', { error: err instanceof Error ? err.message : 'Unknown error' }));
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClearAll = async () => {
    const warning = connected
      ? 'Delete all data on this device? Google Drive sync is on, so your data will come back from Drive on the next sync. To remove it everywhere, disconnect Google Drive first and delete the Trekrček file in your Drive.'
      : t('settings.confirm_delete');
    if (!confirm(warning)) return;
    await clearAllData();
    await loadPeriods();
    setMessage(t('settings.deleted'));
  };

  const [showPrivacy, setShowPrivacy] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const runDrive = async (action: () => Promise<void>) => {
    if (connecting) return;
    setConnecting(true);
    try {
      await action();
    } catch (err) {
      const text = authErrorText(err);
      if (text) setMessage(text);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Turn off Google Drive backup on this device? Your data stays on this device and in your Drive.')) return;
    await disconnectDrive();
  };

  let syncStatusText = '';
  let syncDotClass = 'sync-dot idle';
  if (connected) {
    if (status === 'syncing') {
      syncStatusText = 'Backing up…';
      syncDotClass = 'sync-dot syncing';
    } else if (needsAuth) {
      syncStatusText = 'Waiting for your OK: tap Back up now';
      syncDotClass = 'sync-dot idle';
    } else if (status === 'error') {
      syncStatusText = `Could not reach Google Drive${error ? ` (${error})` : ''}`;
      syncDotClass = 'sync-dot error';
    } else if (lastSyncedAt) {
      syncStatusText = `Backed up ${formatRelativeTime(lastSyncedAt)}`;
      syncDotClass = 'sync-dot success';
    } else {
      syncStatusText = 'Connected';
    }
  }

  if (showPrivacy) {
    return <PrivacyPolicy onClose={() => setShowPrivacy(false)} />;
  }

  return (
    <div className="settings-screen">
      <div className="settings-header">
        <button onClick={onClose} className="settings-back">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          {t('settings.back')}
        </button>
        <h2>{t('settings.title')}</h2>
        <div className="settings-header-spacer" />
      </div>

      <div className="settings-content">
        {DRIVE_SYNC_AVAILABLE && (
          <div className="settings-section">
            <div className="section-title">Google Drive backup</div>
            {connected ? (
              <>
                <div className="sync-status-row">
                  <span className={syncDotClass} />
                  <span className="sync-status-text">{syncStatusText}</span>
                </div>
                <button className="settings-row" onClick={() => runDrive(syncNow)} disabled={connecting}>
                  {connecting ? 'Backing up…' : 'Back up now'}
                </button>
                <button className="settings-row danger" onClick={handleDisconnect}>
                  Turn off Google Drive backup
                </button>
              </>
            ) : (
              <>
                <div className="backup-last">
                  Copies your data to your own Google Drive after every change, and brings it back if this device loses it.
                </div>
                <button className="settings-row" onClick={() => runDrive(connectAndSync)} disabled={connecting}>
                  {connecting ? 'Connecting…' : 'Connect Google Drive'}
                </button>
              </>
            )}
          </div>
        )}

        <div className="settings-section">
          <div className="section-title">Backup file</div>
          <div className="backup-last">
            {lastBackup
              ? `Last backup: ${lastBackup.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
              : 'No backup saved yet'}
          </div>
          <button className="settings-row" onClick={handleExport}>
            Save backup (Google Drive, email…)
          </button>
          <button className="settings-row" onClick={handleImport}>
            Restore from backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="sr-only"
            onChange={handleFile}
          />
          <button className="settings-row danger" onClick={handleClearAll}>
            {t('settings.delete_all')}
          </button>
        </div>

        <div className="settings-section">
          <div className="section-title">Keep your data safe</div>
          <DataSafety />
        </div>

        <div className="settings-section">
          <div className="section-title">{t('settings.about')}</div>
          <div className="settings-about">
            {t('settings.about_text').split('\n').map((line, i) => (
              <span key={i}>{i > 0 && <br />}{line}</span>
            ))}
          </div>
          <div className="settings-disclaimer">
            {t('settings.disclaimer')}
          </div>
          <button className="settings-row" onClick={() => setShowPrivacy(true)}>
            {t('settings.privacy_policy')}
          </button>
          <div className="app-version">
            Version {new Date(__APP_BUILD__).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {message && <div className="settings-message">{message}</div>}
      </div>
    </div>
  );
}
