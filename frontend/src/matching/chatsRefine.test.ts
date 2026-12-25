import { describe, expect, it } from 'vitest';
import { demoMatches } from '../data/demoMatches';
import { en } from '../i18n/en';
import { he } from '../i18n/he';
import { buildChatList, chatDayLabel, dayBucket, outgoingText, searchChats, withDaySeparators } from './chatList';
import type { Message } from '../types';

const now = new Date(2026, 11, 24, 12, 0, 0).getTime();
const at = (daysAgo: number, h = 10, m = 0) => new Date(2026, 11, 24 - daysAgo, h, m).getTime();
const msg = (id: string, ts: number, from = 'me', text = 'hi'): Message => ({ id, from, text, ts });

describe('Chats list', () => {
  const matches = [{ profileId: 'a', createdAt: 1 }, { profileId: 'b', createdAt: 2 }, { profileId: 'c', createdAt: 3 }, { profileId: 'd', createdAt: 4 }];
  const messages = { a: [msg('1', at(3))], b: [msg('2', at(0, 9))], c: [msg('3', at(1))], d: [] };
  it('lists only conversations with messages, newest message first', () => {
    expect(buildChatList(matches, messages).map((r) => r.profileId)).toEqual(['b', 'c', 'a']);
  });
  it('time labels: today, yesterday, this week, older', () => {
    expect(dayBucket(at(0, 9), now)).toBe('today');
    expect(dayBucket(at(1, 23), now)).toBe('yesterday');
    expect(dayBucket(at(4), now)).toBe('week');
    expect(dayBucket(at(20), now)).toBe('older');
  });
  it('searches by participant name only, case-insensitively, and keeps the order', () => {
    const rows = buildChatList(matches, messages);
    const names: Record<string, string> = { a: 'Dana Cohen', b: 'dan', c: 'נועה', d: 'x' };
    expect(searchChats(rows, 'DAN', (id) => names[id]).map((r) => r.profileId)).toEqual(['b', 'a']);
    expect(searchChats(rows, 'נו', (id) => names[id]).map((r) => r.profileId)).toEqual(['c']);
    expect(searchChats(rows, '  ', (id) => names[id])).toHaveLength(3);
    expect(searchChats(rows, 'zzz', (id) => names[id])).toEqual([]);
  });
});

describe('Date separators in a conversation', () => {
  it('adds one separator per calendar day, in order, without touching the messages', () => {
    const thread = [msg('1', at(2, 23, 50)), msg('2', at(1, 0, 5)), msg('3', at(1, 18)), msg('4', at(0, 8))];
    const items = withDaySeparators(thread);
    expect(items.map((i) => i.kind)).toEqual(['day', 'message', 'day', 'message', 'message', 'day', 'message']);
    expect(items.filter((i) => i.kind === 'message').map((i) => (i.kind === 'message' ? i.message.id : ''))).toEqual(['1', '2', '3', '4']);
  });
  it('has no separator for an empty thread and exactly one for a single day', () => {
    expect(withDaySeparators([])).toEqual([]);
    expect(withDaySeparators([msg('1', at(0, 8)), msg('2', at(0, 9))]).filter((i) => i.kind === 'day')).toHaveLength(1);
  });
  it('labels: Today, Yesterday, then weekday and date (year only when different)', () => {
    expect(chatDayLabel(at(0, 8), now, 'en')).toBe('Today');
    expect(chatDayLabel(at(1, 8), now, 'en')).toBe('Yesterday');
    expect(chatDayLabel(at(5), now, 'en')).toMatch(/Friday|Thursday|Saturday|Sunday|Monday|Tuesday|Wednesday/);
    expect(chatDayLabel(at(5), now, 'en')).not.toMatch(/2026/);
    expect(chatDayLabel(new Date(2025, 2, 3).getTime(), now, 'en')).toMatch(/2025/);
    expect(chatDayLabel(at(0), now, 'he-IL')).toBe('היום');
    expect(chatDayLabel(at(1), now, 'he-IL')).toBe('אתמול');
    expect(chatDayLabel(at(9), now, 'he-IL')).toMatch(/דצמבר/);
  });
});

describe('Sending', () => {
  it('rejects empty and whitespace-only messages, keeps emojis and inner line breaks', () => {
    expect(outgoingText('')).toBeNull();
    expect(outgoingText('   \n\t ')).toBeNull();
    expect(outgoingText('  היי 😊  ')).toBe('היי 😊');
    expect(outgoingText('one\ntwo')).toBe('one\ntwo');
  });
});

describe('Copy', () => {
  it('uses the approved placeholder and empty state text', () => {
    expect(he.chat.write).toBe('כתבו הודעה...');
    expect(en.chat.write).toBe('Write a message...');
    expect(he.chats.emptyTitle).toBe('עוד אין שיחות');
    expect(he.chats.emptyBody).toBe('כל שותפות טובה מתחילה בשיחה. מצאתם התאמה? תגידו היי!');
    expect(he.chats.toMatches).toBe('להתאמות שלי');
    expect(en.chats.emptyTitle).toBe('No conversations yet');
    expect(en.chats.emptyBody).toBe('Every great roommate connection starts with a conversation. Found a match? Say hi!');
    expect(en.chats.toMatches).toBe('My matches');
  });
});

describe('Offline demo conversations', () => {
  const demo = demoMatches(Date.now());
  const lastTs = Object.values(demo.messages).map((m) => m[m.length - 1].ts);
  it('cover today, yesterday, this week and older, with short and long messages', () => {
    const n = Date.now();
    const buckets = new Set(lastTs.map((t) => dayBucket(t, n)));
    for (const b of ['yesterday', 'week', 'older']) expect(buckets.has(b as never)).toBe(true);
    const lengths = Object.values(demo.messages).flat().map((m) => m.text.length);
    expect(Math.min(...lengths)).toBeLessThan(30);
    expect(Math.max(...lengths)).toBeGreaterThan(200);
  });
  it('are in chronological order and after their match was made', () => {
    for (const m of demo.matches) {
      const thread = demo.messages[m.profileId] ?? [];
      thread.forEach((x, i) => {
        expect(x.ts).toBeGreaterThan(i === 0 ? m.createdAt : thread[i - 1].ts);
      });
    }
  });
});
