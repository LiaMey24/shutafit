import type { HabitKey, Weekend, PetAttitude } from '../types';

export interface Option {
  id: string;
  label: string;
}

export const AREAS: Option[] = [
  { id: 'tlv', label: 'תל אביב' },
  { id: 'ramatgan', label: 'רמת גן / גבעתיים' },
  { id: 'jlm', label: 'ירושלים' },
  { id: 'haifa', label: 'חיפה' },
  { id: 'beersheva', label: 'באר שבע' },
  { id: 'herzliya', label: 'הרצליה' },
  { id: 'rishon', label: 'ראשון לציון' },
  { id: 'petahtikva', label: 'פתח תקווה' },
];

export const HOBBIES: Option[] = [
  { id: 'pilates', label: 'פילאטיס' },
  { id: 'yoga', label: 'יוגה' },
  { id: 'sports', label: 'ספורט וכושר' },
  { id: 'hiking', label: 'טיולים בטבע' },
  { id: 'dancing', label: 'ריקוד' },
  { id: 'photography', label: 'צילום' },
  { id: 'cooking', label: 'בישול' },
  { id: 'baking', label: 'אפייה' },
  { id: 'mixology', label: 'מיקסולוגיה' },
  { id: 'reading', label: 'קריאה' },
  { id: 'gaming', label: 'גיימינג' },
  { id: 'boardgames', label: 'משחקי קופסה' },
  { id: 'music', label: 'מוזיקה' },
  { id: 'instrument', label: 'נגינה' },
  { id: 'movies', label: 'סרטים וסדרות' },
  { id: 'art', label: 'אמנות ויצירה' },
  { id: 'travel', label: 'טיולים בעולם' },
  { id: 'gardening', label: 'גינון' },
];

/** Offered earlier and no longer in the picker: still kept and shown for people who chose it (they can remove it when editing). */
export const LEGACY_HOBBIES: Option[] = [{ id: 'writing', label: 'כתיבה' }];
export const ALL_HOBBIES: Option[] = [...HOBBIES, ...LEGACY_HOBBIES];

/** Max hobbies a person can pick (also checked by the server). */
export const MAX_HOBBIES = 5;

/** Drops ids that never existed; earlier choices (LEGACY_HOBBIES) stay. */
export function toHobbies(value: unknown): string[] {
  const list: unknown[] = Array.isArray(value) ? value : [];
  return ALL_HOBBIES.map((o) => o.id).filter((id) => list.includes(id));
}

export const SHOWS: Option[] = [
  { id: 'reality', label: 'ריאליטי וטראש' },
  { id: 'news', label: 'חדשות' },
  { id: 'sporttv', label: 'ספורט' },
  { id: 'docu', label: 'דוקו' },
  { id: 'scifi', label: 'מדע בדיוני/פנטזיה' },
  { id: 'comedy', label: 'קומדיה' },
  { id: 'drama', label: 'דרמה' },
  { id: 'none', label: 'לא רואה טלוויזיה' },
  { id: 'any', label: 'לא אכפת לי' },
];

/** These two answers replace the genres rather than adding to them. */
const EXCLUSIVE_SHOWS = ['none', 'any'];

export function pickShows(before: string[], after: string[]): string[] {
  const added = after.find((id) => !before.includes(id));
  if (!added) return after;
  return EXCLUSIVE_SHOWS.includes(added) ? [added] : after.filter((id) => !EXCLUSIVE_SHOWS.includes(id));
}

/** Drops ids that never existed; earlier choices (LEGACY_HOBBIES) stay. */
export function toShows(value: unknown): string[] {
  const list: unknown[] = Array.isArray(value) ? value : [];
  return SHOWS.map((o) => o.id).filter((id) => list.includes(id));
}

export const MUSIC: Option[] = [
  { id: 'pop', label: 'פופ' },
  { id: 'rock', label: 'רוק' },
  { id: 'mizrahi', label: 'מזרחית' },
  { id: 'hiphop', label: 'היפ הופ' },
  { id: 'electronic', label: 'אלקטרוני' },
  { id: 'israeli', label: 'ישראלי' },
  { id: 'mainstream', label: 'כל מה שמיינסטרים' },
];

/** Drops ids that never existed; earlier choices (LEGACY_HOBBIES) stay. */
export function toMusic(value: unknown): string[] {
  const list: unknown[] = Array.isArray(value) ? value : [];
  return MUSIC.map((o) => o.id).filter((id) => list.includes(id));
}

export const WEEKENDS: { id: Weekend; label: string }[] = [
  { id: 'trips', label: 'נוסע/ת לטייל' },
  { id: 'couch', label: 'נטפליקס אנד צ׳יל' },
  { id: 'family', label: 'נוסע/ת למשפחה' },
  { id: 'hosting', label: 'מארח/ת אצלי בבית' },
  { id: 'work', label: 'לימודים/עבודה מהבית' },
  { id: 'sleep', label: 'משלים/ה שעות שינה' },
];

/** Saved profiles may hold the old single answer; values that are no longer offered are dropped. */
export function toWeekends(value: unknown): Weekend[] {
  const list: unknown[] = Array.isArray(value) ? value : [value];
  return WEEKENDS.map((w) => w.id).filter((id) => list.includes(id));
}

/**
 * Behavioral anchoring: each habit is asked as an everyday scenario.
 * Option i maps to scale value i + 1. `levels` are short labels used on cards.
 */
export interface ScaleQuestion<K extends string> {
  key: K;
  topic: string;
  question: string;
  /** Short help shown under the question, before an answer is chosen. */
  hint?: string;
  options: string[];
  levels: string[];
}

export const HABIT_QUESTIONS: ScaleQuestion<HabitKey>[] = [
  {
    key: 'cleanliness',
    topic: 'ניקיון וסדר',
    question: 'כמה חשוב לך בית נקי ומסודר?',
    options: ['נוח לי בבית רגוע ולא מושלם', 'קצת בלגן לא מפריע לי', 'אני אוהב/ת בית מסודר פחות או יותר', 'אני מעדיף/ה בית מסודר וניקיון קבוע', 'בית מסודר ונקי מאוד חשוב לי'],
    levels: ['רגוע בנושא', 'די רגוע', 'חשוב במידה בינונית', 'חשוב', 'חשוב מאוד'],
  },
  {
    key: 'sleep',
    topic: 'שעות שינה',
    question: 'מה סדר השינה המועדף עליך?',
    options: ['אני מעדיף/ה לישון עד 22:00 ולקום מוקדם', 'אני מעדיף/ה ללכת לישון בסביבות 23:00', 'לוח הזמנים שלי גמיש ומשתנה מיום ליום', 'אני מעדיף/ה ללכת לישון בסביבות 01:00', 'אני מעדיף/ה להישאר ער/ה עד שעות הקטנות'],
    levels: ['ציפור בוקר', 'די מוקדם', 'באמצע', 'די מאוחר', 'ציפור לילה'],
  },
  {
    key: 'presence',
    topic: 'נוכחות בבית',
    question: 'כמה זמן את/ה מעדיף/ה לבלות בבית?',
    options: ['אני מעדיף/ה להיות בחוץ רוב היום ולחזור בעיקר לישון', 'אני מעדיף/ה להיות בבית בעיקר בערבים', 'אני אוהב/ת להיות בבית בערך חצי מהיום', 'אני אוהב/ת להיות בבית רוב היום', 'אני אוהב/ת להיות בבית כמעט כל היום, גם לעבודה'],
    levels: ['בעיקר בחוץ', 'בעיקר בערבים', 'חצי מהיום', 'רוב היום', 'בעיקר בבית'],
  },
  {
    key: 'guests',
    topic: 'אירוח חברים',
    question: 'באיזו תדירות נוח לך לארח חברים בבית?',
    options: ['אני מעדיף/ה לא לארח חברים בבית', 'כמה פעמים בחודש מספיק לי', 'בערך פעם בשבוע נוח לי', 'שתיים-שלוש פעמים בשבוע זה בסדר', 'נוח לי לארח חברים כמעט כל יום'],
    levels: ['מעדיף/ה שלא', 'לעיתים רחוקות', 'מדי פעם', 'לעיתים קרובות', 'לעיתים קרובות מאוד'],
  },
  {
    key: 'partner',
    topic: 'ביקורי בן/בת זוג',
    question: 'באיזו תדירות נוח לך לארח בבית את בן/בת הזוג שלך?',
    hint: 'אין לך בן/בת זוג? בחר/י „מעדיף/ה שלא”.',
    options: ['אני מעדיף/ה שלא, או שאין לי בן/בת זוג', 'כמה פעמים בחודש מספיק לי', 'בערך פעם בשבוע נוח לי', 'שתיים-שלוש פעמים בשבוע זה בסדר', 'נוח לי כמעט כל יום'],
    levels: ['מעדיף/ה שלא', 'לעיתים רחוקות', 'מדי פעם', 'לעיתים קרובות', 'לעיתים קרובות מאוד'],
  },
  {
    key: 'noise',
    topic: 'רעש בבית',
    question: 'איזו אווירה נוחה לך בבית?',
    options: ['נוח לי בשקט כמעט מוחלט', 'אני מעדיף/ה בית רגוע ושקט', 'טלוויזיה או מוזיקה ברקע זה בסדר', 'אני נהנה/ית ממוזיקה או קולות לעיתים קרובות', 'אני נהנה/ית מבית רועש ותוסס'],
    levels: ['שקט מאוד', 'שקט', 'בינוני', 'תוסס', 'תוסס מאוד'],
  },
];

export const SOCIAL_QUESTION: ScaleQuestion<'socialBattery'> = {
  key: 'socialBattery',
  topic: 'אנרגיה חברתית',
  question: 'חזרת מיום ארוך והשותפים יושבים בסלון. מה את/ה עושה?',
  options: [
    'ישר לחדר לטעון מצברים',
    'שלום קצר ולחדר',
    'תלוי במצב הרוח',
    'יושב/ת איתם קצת',
    'מתיישב/ת ומספר/ת על כל היום',
  ],
  levels: ['טעינה לבד', 'בעיקר לבד', 'מאוזן', 'אוהב/ת חברה', 'חיית סלון'],
};

export function labelOf(list: Option[], id: string): string {
  return list.find((o) => o.id === id)?.label ?? id;
}

export const PET_TYPES: Option[] = [
  { id: 'dog', label: 'כלב' },
  { id: 'cat', label: 'חתול' },
  { id: 'other', label: 'אחר' },
];

export const PET_ATTITUDES: { id: PetAttitude; label: string }[] = [
  { id: 'yes', label: 'כן' },
  { id: 'preferNot', label: 'מעדיף/ה שלא' },
  { id: 'no', label: 'לא' },
];
