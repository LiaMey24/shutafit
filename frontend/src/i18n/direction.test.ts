import { describe, expect, it } from 'vitest';
import { en } from './en';

// Plain node environment: give the language store the globals it touches.
const mem: Record<string, string> = {};
const html: { lang: string; dir: string } = { lang: '', dir: '' };
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] };
g.document = { documentElement: html };

const sources = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = Object.entries(sources).filter(([f]) => !/\.test\.tsx$/.test(f));
const src = (name: string) => files.find(([f]) => f.endsWith(name))![1];

describe('document language and direction', () => {
  it('Hebrew is RTL and English is LTR, applied immediately, saved, and Hebrew → English → Hebrew is stable', async () => {
    const { useLang, dirOf, applyLang } = await import('./index');
    expect(dirOf('he')).toBe('rtl');
    expect(dirOf('en')).toBe('ltr');
    for (const lang of ['en', 'he', 'en', 'he'] as const) {
      useLang.getState().setLang(lang);
      expect(html.lang).toBe(lang);
      expect(html.dir).toBe(lang === 'he' ? 'rtl' : 'ltr');
      expect(mem['shutafit-lang']).toBe(lang); // persisted for the next load (index.html reads the same key)
    }
    applyLang('en');
    expect(html.dir).toBe('ltr');
  });
  it('index.html applies the saved language before first paint', async () => {
    const page = (await import('../../index.html?raw')).default;
    expect(page).toContain("localStorage.getItem('shutafit-lang')");
    expect(page).toContain("l === 'en' ? 'ltr' : 'rtl'");
  });
});

describe('no double mirroring or physical positioning', () => {
  it('uses no row-reverse, physical margins/padding, text-left/right or physical offsets (except swipe stamps)', () => {
    const bad: string[] = [];
    for (const [f, text] of files) {
      if (f.includes('/brand/')) continue; // logo artwork is direction-independent
      const body = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const m of body.matchAll(/(?:flex-row-reverse|\b-?(?:ml|mr|pl|pr)-(?:\d|\[|px)|\btext-(?:left|right)\b|\b(?:left|right)-(?:\d|\[)|\bborder-(?:l|r)(?:-|\b)|\brounded-(?:l|r|tl|tr|bl|br)(?:-|\b))/g)) {
        // The swipe stamps are physical on purpose: right = like, left = skip in both languages.
        if (f.endsWith('SwipeCard.tsx') && /(?:left|right)-5/.test(m[0])) continue;
        bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('bottom navigation order', () => {
  it('is Profile, Matches, Chats, Discover in the DOM, so it reads right-to-left in Hebrew and left-to-right in English', () => {
    const app = src('App.tsx');
    const at = ["item('/me'", "item('/matches'", "item('/chats'", "item('/discover'"].map((s) => app.indexOf(s));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe('directional icons mirror, others do not', () => {
  it('every arrow / chevron / send icon is flipped for the right direction', () => {
    for (const [f, text] of files) {
      for (const m of text.matchAll(/<(ArrowIcon|SendIcon|ChevronRightIcon)\b[^>]*>/g)) {
        if (f.endsWith('AccessibilityStatement.tsx')) continue; // forced right-to-left page
        expect(m[0], `${f}: ${m[0]}`).toMatch(/(?:ltr|rtl):(?:rotate-180|-scale-x-100)/);
      }
    }
  });
  it('non-directional icons are never mirrored', () => {
    for (const [f, text] of files) {
      for (const m of text.matchAll(/<(HouseIcon|LikeIcon|SunIcon|MoonIcon|CrownIcon|MapPinIcon|AccessibilityIcon|SettingsIcon|NoResultsIcon|WalletIcon|CalendarIcon)\b[^>]*>/g)) {
        expect(m[0], `${f}: ${m[0]}`).not.toMatch(/(?:ltr|rtl):|scale-x/);
      }
    }
  });
});

describe('profile layout', () => {
  it('the compatibility ring sits at the END edge (Hebrew: top left, English: top right), details at the start', () => {
    expect(src('ProfileCardHead.tsx')).toContain('absolute top-3 end-3');
    expect(src('CandidateDetail.tsx')).toContain('absolute top-16 end-4'); // below the floating accessibility button, still at the end edge
    expect(src('ui.tsx')).toMatch(/dir="ltr"[^>]*>\{score\}%/); // the number is never reordered
  });
  it('user-written names, occupations and bios are bidi-isolated without being re-aligned', () => {
    for (const f of ['ProfileCardHead.tsx', 'CandidateDetail.tsx', 'MyProfile.tsx']) expect(src(f)).toMatch(/<bdi>\{(?:profile|other|me)\.name\}<\/bdi>/);
    expect(src('MyProfile.tsx')).not.toContain('dir="auto"');
  });
  it('chat message text picks its own direction while the bubble side follows the interface', () => {
    const chat = src('Chat.tsx');
    expect(chat).toMatch(/dir="auto"[^>]*>\{m\.text\}/);
    expect(chat).toContain('justify-end');
  });
});

describe('translations', () => {
  it('English contains no Hebrew except the language name itself', () => {
    const flat = (o: unknown, p = ''): [string, string][] => (typeof o === 'string' ? [[p, o]] : typeof o === 'object' && o ? Object.entries(o).flatMap(([k, v]) => flat(v, p ? `${p}.${k}` : k)) : []);
    expect(flat(en).filter(([, v]) => /[\u0590-\u05FF]/.test(v)).map(([k]) => k)).toEqual(['lang.he']);
  });
});

describe('layout: balanced margins, shared page titles, floating buttons', () => {
  it('no page keeps an end-side gutter for the accessibility button (it floats in the top end corner like Home does at the start)', () => {
    for (const [f, text] of files) expect(text, f).not.toMatch(/pe-\[3\.25rem\]|pe-\[2\.75rem\]/);
    const toolbar = src('A11yToolbar.tsx');
    expect(toolbar).toContain('fixed inset-x-0 top-0');
    expect(toolbar).toContain('absolute end-3 top-[10px]');
    expect(src('HomeButton.tsx')).toContain('absolute top-[12px] start-[12px]');
  });
  it('My Profile, Matches and Chats share one page-title component (same type, start-aligned, sticky)', () => {
    for (const f of ['MyProfile.tsx', 'Matches.tsx', 'Chats.tsx']) expect(src(f)).toContain('<PageTitle>');
    expect(src('ui.tsx')).toMatch(/sticky top-0 z-30 flow-root min-h-\[64px\] bg-slate-50 px-\[16px\] pb-\[8px\] pt-\[16px\]/);
    // The corners under the floating buttons are kept clear in px, so large text does not widen them.
    expect(src('ui.tsx')).toMatch(/float-start h-\[40px\] w-\[48px\]/);
    expect(src('ui.tsx')).toMatch(/float-end h-\[40px\] w-\[144px\]/);
    expect(src('ui.tsx')).toMatch(/<h1 className="break-words text-2xl font-extrabold">\{children\}<\/h1>/);
  });
});

describe('chips', () => {
  it('the check / cross mark comes before the label (start edge: left in English, right in Hebrew)', () => {
    const design = src('design.tsx');
    const tag = design.slice(design.indexOf('export function Tag'), design.indexOf('export interface SegmentOption'));
    expect(tag.indexOf('{mark &&')).toBeGreaterThan(0);
    expect(tag.indexOf('{mark &&')).toBeLessThan(tag.indexOf('{children}'));
  });
});

describe('regressions found in the final acceptance run', () => {
  it('the conversation log is positioned, so its screen-reader-only labels cannot stretch the page taller than the window', () => {
    expect(src('Chat.tsx')).toMatch(/role="log"[^>]*className="relative flex-1 space-y-2 overflow-y-auto/);
  });
  it('the chat follows the visual viewport only while the message box has focus (no stale height)', async () => {
    for (const chat of [src('Chat.tsx'), src('GroupChat.tsx')]) {
      expect(chat).toContain('onFocus={() => setComposing(true)}');
      expect(chat).toContain('onBlur={() => setComposing(false)}');
      expect(chat).toContain('useKeyboardViewport(endRef)');
    }
    const hook = (await import('../components/useKeyboardViewport.ts?raw')).default;
    expect(hook).toMatch(/if \(!composing \|\| !vv\) \{\s*setViewportH\(null\)/);
  });
  it('the accessibility statement starts below the floating accessibility button and Discover keeps clear of it', () => {
    expect(src('AccessibilityStatement.tsx')).toContain('pt-16 pb-8');
    expect(src('Discover.tsx')).toContain('flex-col px-4 pt-5 pb-3');
    // Title and swipe counter never touch, and the floats keep clear of the corner buttons (px, like the buttons).
    expect(src('Discover.tsx')).toContain('justify-between gap-1.5');
    expect(src('Discover.tsx')).toContain('float-start h-[40px] w-[48px]');
    expect(src('Discover.tsx')).toContain('float-end h-[40px] w-[144px]');
  });
});
