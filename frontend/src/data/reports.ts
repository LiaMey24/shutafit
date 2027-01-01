/** Reasons for reporting a user. The same ids are checked by backend/src/reports.ts and 018_reports.sql. */
export const REPORT_REASONS = ['fake', 'harassment', 'offensive', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_NOTE_MAX = 500;
