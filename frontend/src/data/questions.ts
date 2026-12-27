import type { Profile, ScaleKey, Weekend, PetAttitude } from '../types';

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
  { id: 'fashion', label: 'אופנה' },
  { id: 'travel', label: 'טיולים' },
  { id: 'gardening', label: 'גינון' },
];

/** Offered earlier and no longer in the picker: still kept and shown for people who chose it (they can remove it when editing). */
export const LEGACY_HOBBIES: Option[] = [{ id: 'writing', label: 'כתיבה' }, { id: 'hiking', label: 'טיולים בטבע' }];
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

export const HABIT_QUESTIONS: ScaleQuestion<ScaleKey>[] = [
  {
    key: 'cleanliness',
    topic: 'ניקיון וסדר',
    question: 'הגעת הביתה ואת/ה רואה כלים שנשארו בכיור. איך את/ה עם זה?',
    options: ['לא קריטי לי, זה יכול לחכות', 'קצת מציק, אבל אני זורם/ת', 'תלוי בכמות ובכמה זמן זה שם', 'מפריע לי, כדאי לשטוף באותו יום', 'אין מצב כזה, כלים שוטפים מיד'],
    levels: ['לא קריטי לי', 'די זורם/ת', 'תלוי', 'חשוב לי', 'אין מצב כזה'],
  },
  {
    key: 'socialBattery',
    topic: 'סוללה חברתית',
    question: 'סוף היום הגיע, והשותפים מציעים לשבת יחד בסלון. זורם לך?',
    options: ['פחות, ישר לחדר', 'לא ממש, שלום קצר ולחדר', 'תלוי במצב הרוח', 'בדרך כלל כן, לקצת', 'בדוק שכן, אני שם'],
    levels: ['פחות', 'לא ממש', 'תלוי', 'בדרך כלל כן', 'בדוק שכן'],
  },
  {
    key: 'presence',
    topic: 'נוכחות בבית',
    question: 'ביום שגרתי באמצע השבוע, איפה הכי סביר למצוא אותך?',
    options: ['אני מעדיף/ה להיות בחוץ רוב היום ולחזור בעיקר לישון', 'אני מעדיף/ה להיות בבית בעיקר בערבים', 'אני אוהב/ת להיות בבית בערך חצי מהיום', 'אני אוהב/ת להיות בבית רוב היום', 'אני אוהב/ת להיות בבית כמעט כל היום, גם לעבודה'],
    levels: ['בעיקר בחוץ', 'בעיקר בערבים', 'חצי מהיום', 'רוב היום', 'בעיקר בבית'],
  },
  {
    key: 'weekendHome',
    topic: 'סוף שבוע',
    question: 'איפה הכי סביר למצוא אותך בסוף שבוע?',
    options: ['בעיקר בחוץ: יציאות, טיולים וחברים', 'יותר בחוץ מאשר בבית', 'חצי בבית וחצי בחוץ', 'יותר בבית מאשר בחוץ', 'בעיקר בבית'],
    levels: ['בעיקר בחוץ', 'יותר בחוץ', 'חצי-חצי', 'יותר בבית', 'בעיקר בבית'],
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
    topic: 'אירוח בני זוג',
    question: 'עד כמה מפריע לך שבני זוג יתארחו בדירה?',
    options: ['מפריע מאוד, מעדיף/ה בלי', 'די מפריע, רק לעיתים רחוקות', 'תלוי בתדירות', 'לא כל כך מפריע לי', 'לא מפריע לי, שיתארחו בכיף'],
    levels: ['מפריע מאוד', 'די מפריע', 'תלוי', 'לא כל כך מפריע', 'לא מפריע לי'],
  },
  {
    key: 'noise',
    topic: 'רעש בבית',
    question: 'איזו אווירה נוחה לך בבית?',
    options: ['נוח לי בשקט כמעט מוחלט', 'אני מעדיף/ה בית רגוע ושקט', 'טלוויזיה או מוזיקה ברקע זה בסדר', 'אני נהנה/ית ממוזיקה או קולות לעיתים קרובות', 'אני נהנה/ית מבית רועש ותוסס'],
    levels: ['שקט מאוד', 'שקט', 'בינוני', 'תוסס', 'תוסס מאוד'],
  },
];

export const SOCIAL_QUESTION = HABIT_QUESTIONS.find((q) => q.key === 'socialBattery')!;

/** Scales whose wording starts at the high value, so value 5 sits at the START edge. Stored values keep their meaning. */
export const REVERSED_SCALES: ScaleKey[] = ['socialBattery', 'partner'];

/** The stored values 1–5 in the order they are shown, start edge first. */
export const scalePositions = (key: ScaleKey) => (REVERSED_SCALES.includes(key) ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5]);

export const scaleValue = (p: Profile, key: ScaleKey): number | undefined => (key === 'socialBattery' ? p.personality.socialBattery : p.habits[key]);

export const withScale = (p: Profile, key: ScaleKey, v: number): Profile =>
  key === 'socialBattery' ? { ...p, personality: { ...p.personality, socialBattery: v } } : { ...p, habits: { ...p.habits, [key]: v } };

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
