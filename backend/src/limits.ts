import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

/**
 * Requests per minute, per server instance (counted in memory). Normal use stays far below: a signed-in
 * user polls every 15 s for the lists plus one request per real match, and every 3 s in an open chat,
 * so even 50 matches in two tabs is under half of `user`.
 */
export const LIMITS = { user: 1200, failedAuth: 300, health: 120 };
export type Limits = typeof LIMITS;

/**
 * The address of the client. On Railway the socket belongs to Railway's proxy, which writes the real
 * address to X-Real-IP (replacing anything the client sent). Anywhere else that header is whatever
 * the client typed, so it is ignored.
 */
export function clientIp(req: Request, behindRailway: boolean): string {
  const real = behindRailway ? req.headers['x-real-ip'] : undefined;
  return ipKeyGenerator((typeof real === 'string' && real) || req.socket.remoteAddress || 'unknown');
}

/**
 * Signed-in requests are counted per account, never per address, so people sharing a network (or a proxy
 * address) cannot block each other. Addresses are only used where there is no account: requests with a
 * bad or missing token, and the health check.
 */
export function limiters(limits: Limits, behindRailway: boolean) {
  const limiter = (limit: number, key: (req: Request, userId?: string) => string) =>
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: (req, res) => key(req, res.locals.user?.id),
      // X-Forwarded-For is deliberately unused (see clientIp).
      validate: { xForwardedForHeader: false },
      message: { error: 'too many requests' },
    });
  const byIp = (req: Request) => clientIp(req, behindRailway);
  return {
    user: limiter(limits.user, (req, userId) => userId ?? byIp(req)),
    failedAuth: limiter(limits.failedAuth, byIp),
    health: limiter(limits.health, byIp),
  };
}
