import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import source from '../screens/CandidateDetail.tsx?raw';
import profileSource from '../screens/MyProfile.tsx?raw';
import { HABIT_QUESTIONS } from '../data/questions';
import { en } from '../i18n/en';
import { he } from '../i18n/he';
import { habitLevel } from '../i18n/labels';
import { HABITS_SHARE, HABIT_WEIGHTS, habitsScore, matchScore, scaleValues } from '../matching/score';
import { SEED_PROFILES } from '../data/seedProfiles';
import HabitScale, { HabitScaleInput, HabitScaleLegend } from './HabitScale';
import { HabitFields } from './ProfileFields';
import { emptyProfile } from '../data/newProfile';
import { habitQuestion } from '../i18n/labels';
import onboardingSource from '../screens/Onboarding.tsx?raw';

// zustand renders its initial state on the server, so these render in the default language (Hebrew).
const render = (el: JSX.Element) => renderToStaticMarkup(el);
/** Index of the scale position (0–4) that holds the given marker, or -1. */
function cellOf(html: string, marker: 'you' | 'other'): number {
  const cells = html.split('class="relative flex h-7 w-full').slice(1);
  return cells.findIndex((c) => c.includes(`data-marker="${marker}"`));
}

describe('HabitScale (single, My Profile)', () => {
  it('puts the marker on the answered position with its label', () => {
    const html = render(<HabitScale habit="presence" mine={2} />);
    expect(cellOf(html, 'you')).toBe(3); // presence is shown from value 5
    expect(html).toContain(he.habitScale.presence);
    expect(html).toContain(habitLevel('he', 'presence', 2)); // the selected label comes from the existing scale
    expect(html).toContain(habitLevel('he', 'presence', 1)); // endpoint labels are levels 1 and 5
    expect(html).toContain(habitLevel('he', 'presence', 5));
    expect(html).not.toContain('data-marker="other"');
  });
  it('shows "not answered" without a marker or a default for missing or out-of-range values', () => {
    for (const v of [undefined, 0, 6, 2.5, NaN]) {
      const html = render(<HabitScale habit="noise" mine={v} />);
      expect(html).not.toContain('data-marker');
      expect(html).toContain(he.habitScale.unanswered);
    }
  });
});

describe('HabitScale (comparison)', () => {
  it('shows two distinguishable markers on their own positions', () => {
    const html = render(<HabitScale habit="guests" compare mine={1} theirs={4} />);
    expect(cellOf(html, 'you')).toBe(0);
    expect(cellOf(html, 'other')).toBe(3);
  });
  it('keeps both markers when the answers are equal (different shapes: circle inside diamond)', () => {
    const html = render(<HabitScale habit="cleanliness" compare mine={3} theirs={3} />);
    expect(cellOf(html, 'you')).toBe(2);
    expect(cellOf(html, 'other')).toBe(2);
    expect(html).toContain('rounded-full'); // you: circle
    expect(html).toContain('rotate-45'); // other: diamond
  });
  it('value 5 is the fifth position, whatever the page direction does with it', () => {
    const html = render(<HabitScale habit="presence" compare mine={5} theirs={2} />);
    expect([cellOf(html, 'you'), cellOf(html, 'other')]).toEqual([0, 3]);
    expect(html).not.toMatch(/dir="/); // no direction logic inside the scale: the grid follows the page direction
  });
  it('has an accessible text alternative with both answers', () => {
    const html = render(<HabitScale habit="noise" compare mine={1} theirs={5} />);
    expect(html).toContain(`aria-label="${he.habitScale.noise}. ${he.habitScale.you}: ${habitLevel('he', 'noise', 1)}. ${he.habitScale.other}: ${habitLevel('he', 'noise', 5)}"`);
  });
  it('the legend names both markers', () => {
    const html = render(<HabitScaleLegend otherName="Noa" />);
    expect(html).toContain(he.habitScale.you);
    expect(html).toContain('Noa');
  });
});

describe('Scale names and copy', () => {
  it('uses the requested names in both languages', () => {
    expect(he.habitScale).toMatchObject({ cleanliness: 'ניקיון וסדר', noise: 'רעש בבית', socialBattery: 'אנרגיה חברתית', guests: 'אירוח חברים', partner: 'אירוח בני זוג', presence: 'נוכחות בבית' });
    expect(en.habitScale).toMatchObject({ cleanliness: 'Cleanliness and tidiness', noise: 'Noise level', socialBattery: 'Social energy', guests: 'Friends visiting', partner: 'Partners staying over', presence: 'Presence at home' });
  });
  it('the questionnaire has six scenario questions, five answers each', () => {
    expect(HABIT_QUESTIONS.map((q) => q.key)).toEqual(['cleanliness', 'socialBattery', 'presence', 'guests', 'partner', 'noise']);
    for (const q of HABIT_QUESTIONS) {
      expect(q.options).toHaveLength(5);
      expect(q.levels).toHaveLength(5);
    }
  });
});

describe('Where the habits appear', () => {
  it('the full profile shows living habits once, inside the compatibility comparison', () => {
    expect(source.match(/<HabitScale /g)?.length).toBe(1);
    expect(source).not.toContain("t('detail.compare')");
    const breakdown = source.indexOf("t('detail.breakdown')");
    const housing = source.indexOf("t('profile.housing')");
    const scale = source.indexOf('<HabitScale ');
    expect(scale).toBeGreaterThan(breakdown);
    expect(scale).toBeLessThan(housing);
    expect(source).toContain("t('habitScale.scoreNote')"); // does not imply the habits explain the whole percentage
  });
  it('My Profile uses the same component, read-only, with no per-habit text rows', () => {
    expect(profileSource).toContain('<HabitScale ');
    expect(profileSource).not.toContain('habitLevel');
  });
});

describe('Habit answers feed the unchanged formula', () => {
  const me = { ...SEED_PROFILES[0], id: 'me' };
  const other = SEED_PROFILES[8];
  it('keeps the 60 / 40 split and the habit weights', () => {
    expect(HABITS_SHARE).toBe(0.6);
    expect(HABIT_WEIGHTS).toEqual({ cleanliness: 0.25, noise: 0.2, presence: 0.15, guests: 0.1, partner: 0.1, socialBattery: 0.1 });
  });
  it('editing a habit answer changes the compatibility through the existing calculation', () => {
    const before = matchScore(me, other);
    const edited = { ...me, habits: { ...me.habits, cleanliness: 1 } };
    const after = matchScore(edited, other);
    expect(after.habits).not.toBe(before.habits);
    expect(after.personality).toBe(before.personality); // personality inputs untouched
    expect(Math.round(100 * habitsScore(scaleValues(edited), scaleValues(other)))).toBe(after.habits);
  });
});

describe('HabitScaleInput (onboarding and My Profile editing)', () => {
  const noop = () => {};
  it('has five radio positions named by the existing answers, with the selected one checked', () => {
    for (const q of HABIT_QUESTIONS) {
      const html = render(<HabitScaleInput habit={q.key} value={3} onChange={noop} />);
      expect(html.match(/role="radio"/g)?.length).toBe(5);
      expect(html.match(/aria-checked="true"/g)?.length).toBe(1);
      const { options } = habitQuestion('he', q.key);
      expect(options).toHaveLength(5);
      for (const o of options) expect(html).toContain(`aria-label="${o}"`); // the answers themselves are unchanged
      expect(html).toContain(habitQuestion('he', q.key).question); // so is the question
      expect(cellOfInput(html)).toBe(2); // value 3 -> third position
      expect(html).toContain(habitLevel('he', q.key, 1)); // endpoint labels
      expect(html).toContain(habitLevel('he', q.key, 5));
    }
  });
  it('shows presence from the high value and the sociable scales from the low one, keeping the stored meaning', () => {
    for (const habit of ['socialBattery', 'partner', 'guests', 'noise'] as const) {
      expect(cellOfInput(render(<HabitScaleInput habit={habit} value={5} onChange={noop} />))).toBe(4);
    }
    for (const habit of ['presence'] as const) {
      const html = render(<HabitScaleInput habit={habit} value={5} onChange={noop} />);
      expect(cellOfInput(html)).toBe(0);
      expect(html.indexOf(`>${habitLevel('he', habit, 5)}</span>`)).toBeLessThan(html.indexOf(`>${habitLevel('he', habit, 1)}</span>`));
      expect(cellOf(render(<HabitScale habit={habit} mine={1} />), 'you')).toBe(4);
    }
  });
  it('shows the selected answer in full', () => {
    const html = render(<HabitScaleInput habit="presence" value={5} onChange={noop} />);
    expect(html).toContain(habitQuestion('he', 'presence').options[4]);
    expect(cellOfInput(html)).toBe(0);
  });
  it('does not preselect anything when unanswered (0, missing or out of range)', () => {
    for (const v of [undefined, 0, 7]) {
      const html = render(<HabitScaleInput habit="noise" value={v} onChange={noop} />);
      expect(html).not.toContain('aria-checked="true"');
      expect(html).not.toContain('data-marker');
      expect(html).toContain(he.habitScale.choose);
      expect(html.match(/tabindex="0"/g)?.length).toBe(1); // the group is still reachable by keyboard (first position)
    }
  });
  it('a new profile starts with all six scenarios unanswered', () => {
    const html = render(<HabitFields value={emptyProfile()} update={noop} />);
    expect(html.match(/role="radiogroup"/g)?.length).toBe(6);
    expect(html.match(/role="radio"/g)?.length).toBe(30);
    expect(html).not.toContain('aria-checked="true"');
    expect(Object.values(emptyProfile().habits).every((v) => v === 0)).toBe(true);
  });
  it('the habits step still requires every habit before finishing, and the other questions keep their controls', () => {
    expect(onboardingSource).toContain('HABIT_QUESTIONS.every((q) => (scaleValue(d, q.key) ?? 0) > 0)');
    expect(onboardingSource).toContain('<HabitFields card');
    // Sign-up asks the living habits only; hobbies and personality are optional, added later in My Profile.
    expect(onboardingSource).not.toContain('PersonalityFields');
    expect(onboardingSource).not.toContain('personalityComplete');
    expect(onboardingSource).toContain('<PracticeFields'); // my own practices are asked: other people's deal-breakers are checked against them
    expect(onboardingSource).toContain('<HobbyFields'); // hobbies stay in the last step, optional
    expect(onboardingSource).toContain('HABIT_QUESTIONS.every((q) => (scaleValue(d, q.key) ?? 0) > 0),'); // finishing needs the habits only
  });
  it('edited habit answers reach the comparison and the score through the same stored fields', () => {
    const base = emptyProfile();
    const edited = { ...base, habits: { cleanliness: 4, presence: 3, guests: 1, noise: 5 } };
    const html = render(<HabitScale habit="guests" mine={edited.habits.guests} theirs={4} compare />);
    expect([cellOf(html, 'you'), cellOf(html, 'other')]).toEqual([0, 3]);
  });
});

/** Index (0–4) of the checked radio in an interactive scale. */
function cellOfInput(html: string): number {
  const radios = html.split('role="radio"').slice(1);
  return radios.findIndex((r) => r.includes('aria-checked="true"'));
}
