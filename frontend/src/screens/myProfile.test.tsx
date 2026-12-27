import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import source from './MyProfile.tsx?raw';
import menuSource from '../components/InterfaceLanguageMenu.tsx?raw';
import { HabitFields, HousingFields } from '../components/ProfileFields';
import { emptyProfile } from '../data/newProfile';
import { en } from '../i18n/en';
import { he } from '../i18n/he';

// The test environment is plain node: give the app's browser-only modules the few globals they touch at import time.
const mem: Record<string, string> = {};
const noop = () => {};
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] };
g.document = { documentElement: { classList: { toggle: noop, add: noop, remove: noop }, style: {}, setAttribute: noop, getAttribute: () => null }, querySelector: () => null, addEventListener: noop, removeEventListener: noop };
g.window = Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }), addEventListener: noop, removeEventListener: noop });

// zustand renders its *initial* state during server rendering, so the full screen cannot be rendered with a profile here
// (the browser QA covers it). These tests check the screen's source structure and render the shared pieces directly.

describe('My Profile structure', () => {
  it('has the sections in the requested order', () => {
    const order = ["t('languages.title')", "t('profile.housing')", "t('profile.conditions')", "t('profile.lifestyle')", "t('profile.habitsPersonality')", "t('vibe.title')", "t('settings.title')", "t('profile.subscription')", "t('profile.account')"];
    const at = order.map((s) => source.indexOf(`title={${s}}`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it('every editable section uses the shared pencil + Save/Cancel pattern', () => {
    expect(source.match(/\{\.\.\.common\('/g)?.length).toBe(7); // hobbies, languages, housing, conditions, lifestyle, habits, personality
    expect(source).toContain("t('profile.save')");
    expect(source).toContain("t('profile.confirmNo')");
  });
  it('real accounts get sign-out and no demo controls; demo controls are only offline', () => {
    const cloud = source.indexOf('cloudConfigured ? (');
    const signOut = source.indexOf("t('profile.signOut')");
    const demo = source.indexOf("t('profile.demoSection')");
    expect(cloud).toBeGreaterThan(0);
    expect(signOut).toBeGreaterThan(cloud);
    expect(demo).toBeGreaterThan(signOut); // the demo block is the `: (` branch after sign-out
    const demoBranch = source.slice(demo);
    expect(demoBranch).toContain("t('profile.resetDemo')");
    expect(source.slice(cloud, demo)).not.toContain("t('profile.resetDemo')");
  });
  it('asks for confirmation before the destructive reset', () => {
    expect(source).toMatch(/setConfirming\('reset'\)/);
    expect(source).toMatch(/confirming === 'reset' && \(\s*<ConfirmDialog\s+danger/);
  });
  it('edits the personality answers through the shared fields, and has a single appearance button', () => {
    expect(source).toContain('<PersonalityFields');
    expect(source).toContain('<PracticeFields');
    expect(source).not.toContain('role="switch"');
    expect(source).toContain("t('settings.appearance')");
  });
  it('isolates user-written text (bdi) without re-aligning it away from the interface direction', () => {
    expect(source.match(/<bdi>/g)?.length).toBeGreaterThanOrEqual(3); // name, occupation, bio
    expect(source).not.toContain('dir="auto"');
  });
  it('header buttons are equal height and do not wrap', () => {
    expect(source.match(/min-h-\[48px\] flex-1 items-center justify-center gap-2 whitespace-nowrap/g)?.length).toBe(2);
  });
});

describe('Settings language dropdown', () => {
  it('is a compact dropdown of the two languages in their own names, applied immediately', () => {
    expect(source).toContain('<InterfaceLanguageMenu');
    expect(source).not.toContain('LanguageSwitch'); // the two big buttons are gone from the settings
    expect(menuSource).toContain('<SortMenu');
    expect(menuSource).toMatch(/compact/);
    expect(menuSource).toContain("label: 'עברית', lang: 'he'");
    expect(menuSource).toContain("label: 'English', lang: 'en'");
    expect(menuSource).toContain('setLang(l)');
  });
});

describe('Copy', () => {
  it('uses the approved names in both languages', () => {
    expect(he.profile.editProfile).toBe('עריכת פרופיל');
    expect(he.profile.previewCard).toBe('תצוגת הכרטיס');
    expect(he.profile.habitsPersonality).toBe('הרגלי מגורים');
    expect(he.profile.subscription).toBe('המנוי שלי');
    expect(he.settings.appearance).toBe('מראה האפליקציה');
    expect(en.profile.editProfile).toBe('Edit profile');
    expect(en.profile.previewCard).toBe('Preview card');
    expect(en.profile.habitsPersonality).toBe('Living habits');
    expect(en.profile.subscription).toBe('My subscription');
    expect(en.settings.appearance).toBe('Appearance');
  });
  it('the technical language-direction sentence is gone', () => {
    expect(Object.keys(he.settings)).not.toContain('languageHint');
    expect(Object.keys(en.settings)).not.toContain('languageHint');
  });
});

describe('Shared questionnaire fields used for editing', () => {
  const noUpdate = () => {};
  it('housing: budget slider, areas and move-in, with no card wrapper in My Profile', () => {
    const html = renderToStaticMarkup(<HousingFields value={emptyProfile()} update={noUpdate} />);
    expect(html).toContain('type="range"');
    expect(html).toContain('<select');
    expect(html).not.toContain('rounded-2xl bg-white p-4'); // not a nested card
    const card = renderToStaticMarkup(<HousingFields card value={emptyProfile()} update={noUpdate} />);
    expect(card).toContain('rounded-2xl bg-white p-4');
  });
  it('habits: exactly the five living habits, not the personality questions', () => {
    const html = renderToStaticMarkup(<HabitFields value={emptyProfile()} update={noUpdate} />);
    expect(html.match(/role="radiogroup"/g)?.length).toBe(5);
  });
});

describe('Theme button', () => {
  it('shows on the main screens (and login/onboarding) with the current mode icon; the setting is shared with My Profile', async () => {
    const { default: ThemeToggle } = await import('../components/ThemeToggle');
    const at = (p: string) => renderToStaticMarkup(<MemoryRouter initialEntries={[p]}><ThemeToggle /></MemoryRouter>);
    for (const p of ['/login', '/onboarding', '/discover', '/matches', '/chats', '/me', '/me/card']) expect(at(p)).toContain('<button');
    for (const p of ['/profile/d1', '/chat/d1', '/accessibility']) expect(at(p)).toBe('');
    // the button and the My Profile Appearance control both use the one saved store
    const raw = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const toggle = raw['../components/ThemeToggle.tsx'];
    const mine = raw['./MyProfile.tsx'];
    expect(toggle).toContain("useTheme((s) => s.toggle)");
    expect(mine).toContain("useTheme((s) => s.toggle)");
    expect(toggle).toContain('dark ? <MoonIcon /> : <SunIcon />'); // current mode: sun in light, moon in dark
  });
});

describe('Log out', () => {
  it('is available for real accounts and in the offline demo, and both go to the landing page', () => {
    const logouts = source.match(/t\('profile\.signOut'\)/g) ?? [];
    expect(logouts.length).toBe(2); // account section and demo section
    expect(source).toContain("signOut().then(() => navigate('/welcome'))");
    expect(source).toContain("onClick={() => navigate('/welcome')}");
    expect(source).not.toContain("navigate('/login')");
  });
});

describe('Sign-up can return to the landing page', () => {
  it('the first step offers a way back to /welcome for a new person, next to Cancel for someone editing', async () => {
    const raw = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const onboarding = raw['./Onboarding.tsx'];
    expect(onboarding).toContain("step === 0 && !existing");
    expect(onboarding).toContain("navigate('/welcome')");
    expect(onboarding).toContain("t('onboarding.backToStart')");
    expect(onboarding).toContain("navigate('/me')"); // editing keeps its Cancel
  });
});
