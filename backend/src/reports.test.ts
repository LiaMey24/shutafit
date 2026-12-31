import { describe, expect, it } from 'vitest';
import { REPORT_REASONS, reportBody } from './reports.js';

const ok = { reportedId: 'u-2', reason: 'spam' };

describe('report validation', () => {
  it('accepts every reason, with or without a note', () => {
    for (const reason of REPORT_REASONS) expect(reportBody({ ...ok, reason }, 'u-1')).toEqual({ reportedId: 'u-2', reason, note: null });
    expect(reportBody({ ...ok, note: '  rude  ' }, 'u-1').note).toBe('rude');
    expect(reportBody({ ...ok, note: '   ' }, 'u-1').note).toBeNull();
    expect(reportBody({ ...ok, note: 'a'.repeat(500) }, 'u-1').note).toHaveLength(500);
  });

  it('refuses reporting yourself, an unknown reason, a long note and missing fields', () => {
    expect(() => reportBody({ ...ok, reportedId: 'u-1' }, 'u-1')).toThrow('cannot report yourself');
    for (const reason of ['', 'nope', 1, ['spam'], undefined]) expect(() => reportBody({ ...ok, reason }, 'u-1')).toThrow('invalid reason');
    for (const note of ['a'.repeat(501), 5, ['x']]) expect(() => reportBody({ ...ok, note }, 'u-1')).toThrow('invalid note');
    for (const reportedId of [undefined, '', 7, 'a'.repeat(201)]) expect(() => reportBody({ ...ok, reportedId }, 'u-1')).toThrow();
    expect(() => reportBody(undefined, 'u-1')).toThrow();
  });
});
