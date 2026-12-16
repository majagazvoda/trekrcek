export const TOKEN_KEY = 'lua-gdrive-token';
const EXPIRY_KEY = 'lua-gdrive-expiry';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';

// Pending resolve/reject for the current token request
let pendingResolve: ((token: string) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;
let requestInFlight = false;

let tokenClient: TokenClient | null = null;

function getClientId(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
}

function isGisLoaded(): boolean {
  return typeof google !== 'undefined' && !!google.accounts?.oauth2;
}

function handleTokenResponse(response: TokenResponse): void {
  if (response.error) {
    pendingReject?.(new Error(response.error));
  } else {
    storeToken(response.access_token, response.expires_in);
    pendingResolve?.(response.access_token);
  }
  pendingResolve = null;
  pendingReject = null;
  requestInFlight = false;
}

function handleErrorResponse(error: { type: string; message: string }): void {
  pendingReject?.(new Error(error.type || error.message || 'auth_error'));
  pendingResolve = null;
  pendingReject = null;
  requestInFlight = false;
}

export function initTokenClient(): void {
  if (!isGisLoaded()) return;
  const clientId = getClientId();
  if (!clientId) return;

  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPE,
    callback: handleTokenResponse,
    error_callback: handleErrorResponse,
  });
}

/**
 * Ask Google for a Drive permission and return the access token.
 * 'consent' shows the full consent screen (first time); '' reuses an earlier
 * consent and usually just flashes a small window. Must run from a tap.
 */
export function requestToken(prompt: '' | 'consent' = 'consent'): Promise<string> {
  if (requestInFlight) {
    return Promise.reject(new Error('auth_in_progress'));
  }

  return new Promise((resolve, reject) => {
    if (!isGisLoaded()) {
      reject(new Error('gis_not_loaded'));
      return;
    }
    if (!tokenClient) initTokenClient();
    if (!tokenClient) {
      reject(new Error('gis_not_loaded'));
      return;
    }

    requestInFlight = true;
    pendingResolve = resolve;
    pendingReject = reject;
    tokenClient.requestAccessToken({ prompt });
  });
}

/** The stored token if it is still valid for at least another minute, otherwise null. */
export function getCachedToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiry = Number(localStorage.getItem(EXPIRY_KEY) || 0);
  return token && Date.now() < expiry - 60_000 ? token : null;
}

/** Check if token exists AND is not expired */
export function isConnected(): boolean {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiry = localStorage.getItem(EXPIRY_KEY);
  return !!token && !!expiry && Date.now() < Number(expiry);
}

export function disconnect(): void {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && isGisLoaded()) {
    google.accounts.oauth2.revoke(token, () => {});
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRY_KEY);
}

function storeToken(token: string, expiresIn: number): void {
  localStorage.setItem(TOKEN_KEY, token);
  // Store expiry with 60s buffer
  localStorage.setItem(EXPIRY_KEY, String(Date.now() + (expiresIn - 60) * 1000));
}
