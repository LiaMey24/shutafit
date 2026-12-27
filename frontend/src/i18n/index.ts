import { useCallback } from 'react';
import { create } from 'zustand';
import { en } from './en';
import { he, type MessageKey, type Messages } from './he';

export type Lang = 'he' | 'en';
export type Dir = 'rtl' | 'ltr';
export type { MessageKey };

export const LANGS: readonly Lang[] = ['he', 'en'];
export const LANG_STORAGE_KEY = 'shutafit-lang';
const DICTS: Record<Lang, Messages> = { he, en };

export const dirOf = (lang: Lang): Dir => (lang === 'he' ? 'rtl' : 'ltr');
export const localeOf = (lang: Lang): string => (lang === 'he' ? 'he-IL' : 'en-IL');

/** Base names of plural groups: a group `x` has the keys `xOne`, optionally `xTwo`, and `xOther`. */
export type PluralBase = MessageKey extends infer K ? (K extends `${infer B}Other` ? B : never) : never;

function lookup(dict: Messages, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

/** Pure translate function (also used by tests). Falls back to Hebrew, then to the key itself. */
export function translate(lang: Lang, key: MessageKey, params?: Record<string, string | number>): string {
  const raw = lookup(DICTS[lang], key) ?? lookup(he, key) ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/**
 * Plural-aware translate. Picks `<base>One`, `<base>Two` (Hebrew dual) or `<base>Other` using the
 * language's CLDR plural rules (Intl.PluralRules); `{n}` is filled in automatically.
 */
export function translatePlural(lang: Lang, base: PluralBase, n: number, params: Record<string, string | number> = {}): string {
  const rule = new Intl.PluralRules(lang === 'he' ? 'he-IL' : 'en').select(n);
  const suffix = rule === 'one' ? 'One' : rule === 'two' ? 'Two' : 'Other';
  const key = (lookup(DICTS[lang], `${base}${suffix}`) !== undefined ? `${base}${suffix}` : `${base}Other`) as MessageKey;
  return translate(lang, key, { n, ...params });
}

export function isLang(v: unknown): v is Lang {
  return v === 'he' || v === 'en';
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* localStorage unavailable */
  }
  return 'he'; // the product is Hebrew-first
}

/** Sets <html lang dir> and the meta description language so CSS (rtl:/ltr: variants) and screen readers follow. */
export function applyLang(lang: Lang) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = lang;
  html.dir = dirOf(lang);
}

interface LangState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

/** The chosen interface language, persisted under `shutafit-lang` (a plain string, read early by index.html). */
export const useLang = create<LangState>((set) => ({
  lang: initialLang(),
  setLang: (lang) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    applyLang(lang);
    set({ lang });
  },
}));

applyLang(useLang.getState().lang);

/** Hook for components: `const { t, lang, dir, locale } = useT();` */
export function useT() {
  const lang = useLang((s) => s.lang);
  const t = useCallback((key: MessageKey, params?: Record<string, string | number>) => translate(lang, key, params), [lang]);
  const tp = useCallback((base: PluralBase, n: number, params?: Record<string, string | number>) => translatePlural(lang, base, n, params), [lang]);
  return { t, tp, lang, dir: dirOf(lang), locale: localeOf(lang) };
}
