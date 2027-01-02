import { apiUrl, getToken } from './neon';

/** A call the backend did not accept. 401: no valid login token. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** The account this window is showing. A login in another tab changes the browser's token under an open one. */
let account: string | null = null;
export function setApiAccount(id: string | null) {
  account = id;
}

/** The user id a login token belongs to. */
function subject(token: string): unknown {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
  } catch {
    return undefined;
  }
}

/** Calls the backend as the signed-in user. Throws on any non-2xx answer. */
export async function api<T>(method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const expected = account;
  const token = await getToken();
  if (!token) throw new ApiError('not signed in', 401);
  // Never one account's data under another one's login.
  if (expected && subject(token) !== expected) throw new ApiError('signed in as another account', 401);
  const res = await fetch(`${apiUrl}/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new ApiError(`${method} ${path}: ${res.status}`, res.status);
  return (await res.json()) as T;
}
