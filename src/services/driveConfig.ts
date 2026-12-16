/** Google Drive sync only works once a Google client ID is configured in Vercel. */
export const DRIVE_SYNC_AVAILABLE = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
