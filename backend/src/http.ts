import type { Request, Response } from 'express';
import { asUser, type Query, type User } from './db.js';

export class BadRequest extends Error {}

export function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value || value.length > max) throw new BadRequest('invalid text');
  return value;
}

/** Wraps a handler: runs it as the signed-in user and sends its return value as JSON. */
export const handle = (fn: (q: Query, user: User, req: Request) => Promise<unknown>) => async (req: Request, res: Response) => {
  const user = res.locals.user as User;
  try {
    res.json((await asUser(user, (q) => fn(q, user, req))) ?? { ok: true });
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    // 42501: blocked by RLS. Classes 22 and 23: bad data or a broken constraint.
    if (code === '42501') return void res.status(403).json({ error: 'forbidden' });
    if (e instanceof BadRequest || /^2[23]/.test(code)) return void res.status(400).json({ error: 'bad request' });
    console.error('[api]', req.method, req.path, e);
    res.status(500).json({ error: 'server error' });
  }
};
