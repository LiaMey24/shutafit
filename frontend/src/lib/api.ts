import { apiUrl, getToken } from './neon';

/** A request that did not succeed. status 401 also means "no login token"; 0 means no answer in time. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const TIMEOUT_MS = 20_000;

/** The user id inside a login token (the backend verifies the token; here it only guards against a mix-up). */
function tokenUser(token: string): string | undefined {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
  } catch {
    return undefined;
  }
}

/**
 * Calls the backend as the signed-in user. Throws ApiError on any non-2xx answer or timeout.
 * With `as`, refuses to send when the browser's login now belongs to someone else (e.g. changed in another tab).
 */
export async function api<T>(method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: unknown, as?: string): Promise<T> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ApiError(`${method} ${path}: timeout`, 0));
      abort.abort();
    }, TIMEOUT_MS);
  });
  const call = async () => {
    const token = await getToken();
    if (!token || (as && tokenUser(token) !== as)) throw new ApiError('not signed in', 401);
    const res = await fetch(`${apiUrl}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: abort.signal,
    });
    if (!res.ok) throw new ApiError(`${method} ${path}: ${res.status}`, res.status);
    return (await res.json()) as T;
  };
  try {
    return await Promise.race([call(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
