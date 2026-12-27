import { describe, expect, it } from 'vitest';
import { DEMO_HOUSES } from '../data/demoHouses';
import { demoProfile } from '../data/demoProfile';
import { SEED_PROFILES } from '../data/seedProfiles';
import { houseClashes, houseHabits, houseScore } from './house';

const membersOf = (ids: string[]) => ids.map((id) => SEED_PROFILES.find((p) => p.id === id)!);

describe('house looking for a roommate', () => {
  const me = demoProfile();

  it('averages the members habits', () => {
    const [a, b] = membersOf(['d1', 'd9']);
    expect(houseHabits([a, b]).cleanliness).toBe((a.habits.cleanliness + b.habits.cleanliness) / 2);
  });

  it('gives 100 to someone who matches the only member exactly', () => {
    const [a] = membersOf(['d21']);
    expect(houseScore(a, [a])).toBe(100);
  });

  it('checks deal-breakers against every member', () => {
    const house = { id: 'x', area: 'tlv', rent: 2500, about: '', memberIds: ['d1', 'd4'] };
    expect(houseClashes(me, house, membersOf(house.memberIds))).toContain('עישון');
  });

  it('checks the room rent and area, not the members search preferences', () => {
    const house = { id: 'x', area: 'haifa', rent: 9000, about: '', memberIds: ['d21'] };
    expect(houseClashes(me, house, membersOf(house.memberIds))).toEqual(['תקציב', 'אזור']);
  });

  it('has demo houses with real members, and at least two that the demo profile can join', () => {
    for (const h of DEMO_HOUSES) expect(membersOf(h.memberIds).every(Boolean)).toBe(true);
    expect(DEMO_HOUSES.filter((h) => houseClashes(me, h, membersOf(h.memberIds)).length === 0).length).toBeGreaterThanOrEqual(2);
  });
});
