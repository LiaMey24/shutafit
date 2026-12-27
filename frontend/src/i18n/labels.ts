import type { Option } from '../data/questions';
import { HABIT_QUESTIONS, SOCIAL_QUESTION, labelOf } from '../data/questions';
import type { Lang } from './index';

/**
 * English labels for the Hebrew option lists in src/data/questions.ts, keyed by option id
 * (ids are unique across the lists). Hebrew stays in questions.ts as the source of truth.
 */
const EN_OPTIONS: Record<string, string> = {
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
  gaming: '🎮 Gaming',
  cooking: '🍳 Cooking',
  sports: '🏃 Sports',
  reading: '📚 Reading',
  instrument: '🎸 Playing music',
  cocktails: '🍸 Mixology',
  hiking: '🥾 Hiking',
  yoga: '🧘 Yoga',
  art: '🎨 Art',
  boardgames: '🎲 Board games',
  photography: '📷 Photography',
  dancing: '💃 Dancing',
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
  cleanliness: { topic: 'Cleanliness and order', levels: ['Easygoing', 'Relaxed', 'Average', 'Tidy', 'Spotless'] },
  sleep: { topic: 'Sleep hours', levels: ['Early bird', 'Fairly early', 'In between', 'Fairly late', 'Night owl'] },
  presence: { topic: 'Time at home', levels: ['Rarely home', 'Mostly evenings', 'Half and half', 'Home a lot', 'Works from home'] },
  guests: { topic: 'Hosting', levels: ['Quiet haven', 'Rarely hosts', 'Hosts sometimes', 'Hosts often', 'Central station'] },
  noise: { topic: 'Noise at home', levels: ['Total silence', 'Quiet', 'Moderate', 'Music in the background', 'Loud and happy'] },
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
