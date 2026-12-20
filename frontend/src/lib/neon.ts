import { createClient } from '@neon/neon-js';

const authUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;

/** False when .env.local is missing: the app then runs offline on localStorage only. */
export const cloudConfigured = !!authUrl && !!dataApiUrl;

/**
 * One client for Neon Auth (login) and the Neon Data API (Postgres over REST).
 * The user's JWT is attached automatically; access is enforced by Row Level Security in the database.
 * Only public URLs live here: no database password or connection string ever reaches the browser.
 */
export const neon = createClient({
  auth: { url: authUrl ?? 'http://localhost/disabled/auth' },
  dataApi: { url: dataApiUrl ?? 'http://localhost/disabled/rest/v1' },
});
