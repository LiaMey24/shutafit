import { describe, expect, it } from 'vitest';
import { buildChatList, dayBucket } from './chatList';

const msg = (id: string, ts: number) => ({ id, from: 'me', text: id, ts });

describe('buildChatList', () => {
  it('keeps only matches with messages, newest conversation first', () => {
    const matches = [
      { profileId: 'a', createdAt: 1 },
      { profileId: 'b', createdAt: 2 },
      { profileId: 'c', createdAt: 3 },
    ];
    const rows = buildChatList(matches, { a: [msg('a1', 100)], b: [], c: [msg('c1', 50), msg('c2', 300)] });
    expect(rows.map((r) => r.profileId)).toEqual(['c', 'a']);
    expect(rows[0].last.id).toBe('c2');
  });
});

describe('dayBucket', () => {
  const now = new Date(2026, 11, 24, 15, 0).getTime();
  const at = (d: number, h = 9) => new Date(2026, 11, d, h, 0).getTime();
  it('buckets by calendar day, not by 24-hour distance', () => {
    expect(dayBucket(at(24, 0), now)).toBe('today');
    expect(dayBucket(at(23, 23), now)).toBe('yesterday');
    expect(dayBucket(at(20), now)).toBe('week');
    expect(dayBucket(at(10), now)).toBe('older');
  });
});
