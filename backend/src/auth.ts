import type { RequestHandler } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { User } from './db.js';

/** Verifies the Neon Auth JWT in the Authorization header and sets res.locals.user. */
export function requireUser(authUrl: string, keys?: JWTVerifyGetKey): RequestHandler {
  const base = authUrl.replace(/\/$/, '');
  const jwks = keys ?? createRemoteJWKSet(new URL(`${base}/.well-known/jwks.json`));
  const issuer = new URL(base).origin;

  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return void res.status(401).json({ error: 'unauthorized' });
    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, algorithms: ['EdDSA'] });
      // Anonymous tokens have no email and must not get in.
      if (!payload.sub || typeof payload.email !== 'string') throw new Error('not a user token');
      res.locals.user = { id: payload.sub, email: payload.email } satisfies User;
      next();
    } catch {
      res.status(401).json({ error: 'unauthorized' });
    }
  };
}
