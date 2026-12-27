import type { Option } from '../data/questions';
import { HABIT_QUESTIONS, SOCIAL_QUESTION, labelOf } from '../data/questions';
import { PINNED_LANGUAGE_IDS } from '../data/languages';
import { translate, type Lang, type MessageKey } from './index';

/**
 * English labels for the Hebrew option lists in src/data/questions.ts, keyed by option id
 * (ids are unique across the lists). Hebrew stays in questions.ts as the source of truth.
 */
const EN_OPTIONS: Record<string, string> = {
  // Added by the questionnaire update (weekend, TV, music, hobbies, pets)
  music: 'Music', movies: 'Movies & TV', writing: 'Writing', news: 'News', none: "Don't watch TV", any: "Don't care", israeli: 'Israeli', mainstream: 'Whatever is mainstream',
  hosting: 'Hosting at my place', work: 'Studying / working from home', sleep: 'Catching up on sleep',
  dog: 'Dog', cat: 'Cat', other: 'Other', preferNot: 'Prefer not', yes: 'Yes', no: 'No',
  // areas
  tlv: 'Tel Aviv',
  ramatgan: 'Ramat Gan / Givatayim',
  jlm: 'Jerusalem',
  haifa: 'Haifa',
  beersheva: 'Beer Sheva',
  herzliya: 'Herzliya',
  rishon: 'Rishon LeZion',
  petahtikva: 'Petah Tikva',
  // hobbies
  pilates: 'Pilates',
  yoga: 'Yoga',
  sports: 'Sports & fitness',
  hiking: 'Hiking',
  dancing: 'Dancing',
  photography: 'Photography',
  cooking: 'Cooking',
  baking: 'Baking',
  mixology: 'Mixology',
  reading: 'Reading',
  gaming: 'Gaming',
  boardgames: 'Board games',
  instrument: 'Playing an instrument',
  art: 'Arts & crafts',
  travel: 'Travel',
  gardening: 'Gardening',
  cocktails: 'Mixology',
  // shows
  drama: 'Drama',
  comedy: 'Comedy',
  reality: 'Reality',
  scifi: 'Sci-fi and fantasy',
  crime: 'Thrillers and crime',
  anime: 'Anime',
  docu: 'Documentaries',
  sporttv: 'Sports on TV',
  // music
  indie: 'Indie',
  pop: 'Pop',
  rock: 'Rock',
  mizrahi: 'Mizrahi',
  hiphop: 'Hip hop',
  electronic: 'Electronic',
  classical: 'Classical',
  silence: 'Total silence',
  // weekends
  trips: '🌄 Early-morning trip',
  parties: '🎉 Out until the small hours',
  couch: '🛋️ Pajamas and Netflix',
  family: '🍲 Family meals',
  mixed: '🔀 A bit of everything',
};

const EN_HABITS: Record<string, { topic: string; levels: string[] }> = {
  cleanliness: { topic: 'Cleanliness and order', levels: ['Relaxed about it', 'Fairly relaxed', 'Moderately important', 'Important', 'Very important'] },
  sleep: { topic: 'Sleep hours', levels: ['Early bird', 'Fairly early', 'In between', 'Fairly late', 'Night owl'] },
  presence: { topic: 'Time at home', levels: ['Mostly out', 'Mostly evenings', 'Half the day', 'Most of the day', 'Mostly at home'] },
  guests: { topic: 'Hosting', levels: ['Prefer not to', 'Rarely', 'Sometimes', 'Often', 'Very often'] },
  noise: { topic: 'Noise at home', levels: ['Very quiet', 'Quiet', 'Moderate', 'Lively', 'Very lively'] },
  socialBattery: { topic: 'Social energy', levels: ['Recharging alone', 'Mostly alone', 'Balanced', 'Enjoys company', 'Living-room animal'] },
};

/** Label of an option id in the given language (falls back to the Hebrew label, then the id). */
export function optionLabel(lang: Lang, list: Option[], id: string): string {
  if (lang === 'en') return EN_OPTIONS[id] ?? labelOf(list, id);
  return labelOf(list, id);
}

const HEBREW_HABITS = [...HABIT_QUESTIONS, SOCIAL_QUESTION];

export function habitTopic(lang: Lang, key: string): string {
  if (lang === 'en') return EN_HABITS[key]?.topic ?? key;
  return HEBREW_HABITS.find((q) => q.key === key)?.topic ?? key;
}

/** Short level label for a 1–5 answer. */
export function habitLevel(lang: Lang, key: string, value: number): string {
  if (lang === 'en') return EN_HABITS[key]?.levels[value - 1] ?? String(value);
  return HEBREW_HABITS.find((q) => q.key === key)?.levels[value - 1] ?? String(value);
}

const EN_QUESTIONS: Record<string, { question: string; options: string[] }> = {
  cleanliness: {
    question: "How important is a clean and tidy home to you?",
    options: ['I am comfortable with a lived-in home', 'A little clutter does not bother me', 'I like a reasonably tidy home', 'I prefer a tidy home with regular cleaning', 'A very tidy, clean home matters a lot to me'],
  },
  sleep: {
    question: "What is your preferred sleep schedule?",
    options: ['I prefer to be asleep by 22:00 and up early', 'I prefer to go to bed around 23:00', 'My schedule is flexible and varies by day', 'I prefer to go to bed around 01:00', 'I prefer to stay up into the small hours'],
  },
  presence: {
    question: "How much time do you prefer to spend at home?",
    options: ['I prefer to be out most of the day and home mainly to sleep', 'I prefer to be home mostly in the evenings', 'I like to be home about half the day', 'I like to be home most of the day', 'I like to be home nearly all day, including for work'],
  },
  guests: {
    question: "How often do you feel comfortable hosting guests at home?",
    options: ['I prefer a home without guests', 'A few times a month is enough for me', 'About once a week is comfortable', 'Two or three times a week is fine', 'I am comfortable with guests most days'],
  },
  noise: {
    question: "What kind of atmosphere do you feel most comfortable with at home?",
    options: ['I am most comfortable in near silence', 'I prefer a calm, quiet home', 'Some TV or music in the background is fine', 'I enjoy music or voices around fairly often', 'I enjoy a loud, lively home'],
  },
  socialBattery: {
    question: 'You come back from a long day and your roommates are sitting in the living room. What do you do?',
    options: ['Straight to my room to recharge', 'A quick hello, then to my room', 'Depends on my mood', 'I sit with them for a bit', 'I sit down and tell them about my whole day'],
  },
};

/** The scenario question and its five answers (answer i is scale value i + 1). */
export function habitQuestion(lang: Lang, key: string): { question: string; options: string[] } {
  if (lang === 'en' && EN_QUESTIONS[key]) return EN_QUESTIONS[key];
  const q = HEBREW_HABITS.find((x) => x.key === key);
  return { question: q?.question ?? key, options: q?.options ?? [] };
}

const displayNames: Partial<Record<Lang, Intl.DisplayNames>> = {};

/**
 * The name of a spoken language for display. The six pinned languages use the hand-written dictionary labels; every other code
 * is named by `Intl.DisplayNames` in the interface language, so it needs no translation by hand. The stored id never changes.
 */
export function languageLabel(id: string, lang: Lang): string {
  if ((PINNED_LANGUAGE_IDS as readonly string[]).includes(id)) return translate(lang, `languages.${id}` as MessageKey);
  try {
    const dn = (displayNames[lang] ??= new Intl.DisplayNames([lang === 'he' ? 'he-IL' : 'en'], { type: 'language' }));
    const name = dn.of(id);
    if (name && name !== id) return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1);
  } catch {
    /* unknown code: fall through */
  }
  return id.toUpperCase();
}
