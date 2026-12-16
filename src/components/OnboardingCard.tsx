import { useState } from 'react';
import { useI18n } from '../i18n/context';
import { DRIVE_SYNC_AVAILABLE } from '../services/driveConfig';
import { connectAndSync } from '../services/syncService';
import { authErrorText } from './DriveSyncCard';

interface Props {
  onImport: () => void;
  onLogFirst: () => void;
}

export default function OnboardingCard({ onImport, onLogFirst }: Props) {
  const { t } = useI18n();
  const [restoring, setRestoring] = useState(false);
  const [message, setMessage] = useState('');

  // After a new phone or lost browser data: bring everything back from Google Drive
  const handleRestoreFromDrive = async () => {
    if (restoring) return;
    setRestoring(true);
    setMessage('');
    try {
      await connectAndSync();
    } catch (err) {
      setMessage(authErrorText(err));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="onboarding-card">
      <h2 className="onboarding-title">{t('onboarding.welcome')}</h2>
      <p className="onboarding-subtitle">{t('onboarding.subtitle')}</p>

      <div className="onboarding-buttons">
        {DRIVE_SYNC_AVAILABLE && (
          <button className="btn-primary" onClick={handleRestoreFromDrive} disabled={restoring}>
            {restoring ? 'Restoring…' : 'Restore from Google Drive'}
          </button>
        )}
        <button className={DRIVE_SYNC_AVAILABLE ? 'btn-secondary' : 'btn-primary'} onClick={onImport}>
          {DRIVE_SYNC_AVAILABLE ? 'Restore from a backup file' : t('onboarding.import')}
        </button>
        <button className="btn-secondary" onClick={onLogFirst}>
          {t('onboarding.log_first')}
        </button>
      </div>

      {message && <p className="backup-error">{message}</p>}

      <p className="onboarding-privacy">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        {' '}{t('onboarding.privacy')}
      </p>
    </div>
  );
}
