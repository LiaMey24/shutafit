import { Router } from 'express';
import { BadRequest, handle, text } from './http.js';

/** Same ids as frontend/src/data/reports.ts and the check in 018_reports.sql. */
export const REPORT_REASONS = ['fake', 'harassment', 'offensive', 'spam', 'other'];
export const NOTE_MAX = 500;

export function reportBody(body: unknown, reporterId: string): { reportedId: string; reason: string; note: string | null } {
  const { reportedId, reason, note } = (body ?? {}) as Record<string, unknown>;
  const to = text(reportedId, 200);
  if (to === reporterId) throw new BadRequest('cannot report yourself');
  if (typeof reason !== 'string' || !REPORT_REASONS.includes(reason)) throw new BadRequest('invalid reason');
  if (note !== undefined && note !== null && (typeof note !== 'string' || note.length > NOTE_MAX)) throw new BadRequest('invalid note');
  return { reportedId: to, reason, note: (note as string | undefined)?.trim() || null };
}

export const reports = Router();

/**
 * Adds a report. A repeat for the same person answers the same and changes nothing. The insert has no
 * conflict target and no RETURNING: both would need SELECT, which users do not have on this table.
 */
reports.post('/', handle(async (q, user, req) => {
  const r = reportBody(req.body, user.id);
  await q('insert into reports (reporter_id, reported_id, reason, note) values ($1, $2, $3, $4) on conflict do nothing', [
    user.id,
    r.reportedId,
    r.reason,
    r.note,
  ]);
}));
