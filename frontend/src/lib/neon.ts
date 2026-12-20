import { createInternalNeonAuth } from '@neon/neon-js/auth';

const authUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
export const apiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');

/** False when .env.local is missing: the app then runs offline on localStorage only. */
export const cloudConfigured = !!authUrl && !!apiUrl;

/** Neon Auth (login). Data goes through our backend, which gets the user's JWT on every request. */
const neonAuth = createInternalNeonAuth(authUrl ?? 'http://localhost/disabled/auth');
export const auth = neonAuth.adapter;
export const getToken = () => neonAuth.getJWTToken();
