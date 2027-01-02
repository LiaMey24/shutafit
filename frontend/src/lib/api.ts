import { apiUrl, getToken } from './neon';

/** A call the backend did not accept. 401: no valid login token. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls the backend as the signed-in user. Throws on any non-2xx answer. */
export async function api<T>(method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const token = await getToken();
  if (!token) throw new ApiError('not signed in', 401);
  const res = await fetch(`${apiUrl}/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new ApiError(`${method} ${path}: ${res.status}`, res.status);
  return (await res.json()) as T;
}
