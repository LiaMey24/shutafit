import { describe, expect, it } from 'vitest';
import { demoProfile } from '../data/demoProfile';
import { SEED_PROFILES } from '../data/seedProfiles';
import { buildDeckFrom } from '../store/deck';
import { MIN_COMPARABLE_WEIGHT, SHOW_PERSONALITY_SCORE, livingScore, personalityCompat } from './score';

const me = demoProfile();
const other = SEED_PROFILES[2];

describe('living compatibility is the everyday scenarios only', () => {
  it('does not change when hobbies, weekend tags, TV or music change', () => {
    const base = livingScore(me, other);
    const changed = { ...other, personality: { socialBattery: other.personality.socialBattery, weekend: ['sleep'], hobbies: ['gardening', 'pilates'], shows: ['news'], music: ['israeli'] } as typeof other.personality };
    const none = { ...other, personality: { socialBattery: other.personality.socialBattery, weekend: [], hobbies: [], shows: [], music: [] } as typeof other.personality };
    expect(livingScore(me, changed)).toBe(base);
    expect(livingScore(me, none)).toBe(base);
    expect(livingScore({ ...me, personality: { ...changed.personality, socialBattery: me.personality.socialBattery } }, other)).toBe(base);
  });
  it('does change with social battery, which is one of the scenarios', () => {
    const far = { ...other, personality: { ...other.personality, socialBattery: me.personality.socialBattery === 5 ? 1 : 5 } };
    expect(livingScore(me, far)).not.toBe(livingScore(me, { ...other, personality: { ...other.personality, socialBattery: me.personality.socialBattery } }));
  });
  it('orders the Discover deck and decides nothing else: same people, same order whatever the personality answers', () => {
    const pool = SEED_PROFILES;
    const strip = (p: (typeof pool)[number]) => ({ ...p, personality: { socialBattery: p.personality.socialBattery, weekend: [], hobbies: [], shows: [], music: [] } as typeof p.personality });
    const a = buildDeckFrom(pool, me, {});
    const b = buildDeckFrom(pool.map(strip), strip(me), {});
    expect(b.map((c) => [c.profile.id, c.score])).toEqual(a.map((c) => [c.profile.id, c.score]));
    // Without "prefer not" answers the deck follows the score exactly (preferences.test.ts covers the rest).
    const plain = buildDeckFrom(pool, { ...me, roommatePrefs: undefined }, {}).map((c) => c.score);
    expect(plain).toEqual([...plain].sort((x, y) => y - x));
  });
});

describe('personality compatibility (hidden until the team agrees the minimum)', () => {
  const p = (x: Partial<typeof me.personality>) => ({ socialBattery: 0, weekend: [], hobbies: [], shows: [], music: [], ...x }) as typeof me.personality;
  it('stays hidden by default', () => expect(SHOW_PERSONALITY_SCORE).toBe(false));
  it('uses only the questions both people answered and never invents a neutral value', () => {
    const r = personalityCompat(p({ hobbies: ['yoga', 'cooking'], socialBattery: 4 }), p({ hobbies: ['yoga', 'cooking'], socialBattery: 4, music: ['pop'] }));
    expect(r).toEqual({ percent: 100, answered: 2, weight: 0.55 });
  });
  it('gives no percentage below the proposed minimum of comparable weight', () => {
    expect(MIN_COMPARABLE_WEIGHT).toBe(0.5);
    expect(personalityCompat(p({ hobbies: ['yoga'] }), p({ hobbies: ['yoga'] })).percent).toBeNull(); // hobbies alone carry 0.30
    expect(personalityCompat(p({}), p({ hobbies: ['yoga'], socialBattery: 3 })).percent).toBeNull(); // nothing comparable
    expect(personalityCompat(p({ shows: ['any'], music: ['pop'], weekend: ['trips'] }), p({ shows: ['any'], music: ['pop'], weekend: ['trips'] })).percent).toBeNull(); // "don't care" is not an answer
  });
  it('is symmetric and between 0 and 100', () => {
    const a = p({ hobbies: ['yoga', 'cooking', 'art'], socialBattery: 1, weekend: ['trips'] });
    const b = p({ hobbies: ['cooking', 'gaming'], socialBattery: 5, weekend: ['couch'] });
    const ab = personalityCompat(a, b), ba = personalityCompat(b, a);
    expect(ab).toEqual(ba);
    expect(ab.percent).toBeGreaterThanOrEqual(0);
    expect(ab.percent).toBeLessThanOrEqual(100);
  });
});
