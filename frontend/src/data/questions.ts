import type { HabitKey, Weekend } from '../types';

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
  { id: 'gaming', label: '🎮 גיימינג' },
  { id: 'cooking', label: '🍳 בישול' },
  { id: 'sports', label: '🏃 ספורט' },
  { id: 'reading', label: '📚 קריאה' },
  { id: 'instrument', label: '🎸 נגינה' },
  { id: 'cocktails', label: '🍸 מיקסולוגיה' },
  { id: 'hiking', label: '🥾 טיולים' },
  { id: 'yoga', label: '🧘 יוגה' },
  { id: 'art', label: '🎨 אמנות' },
  { id: 'boardgames', label: '🎲 משחקי קופסה' },
  { id: 'photography', label: '📷 צילום' },
  { id: 'dancing', label: '💃 ריקוד' },
];

export const SHOWS: Option[] = [
  { id: 'drama', label: 'דרמה' },
  { id: 'comedy', label: 'קומדיה' },
  { id: 'reality', label: 'ריאליטי' },
  { id: 'scifi', label: 'מדע בדיוני ופנטזיה' },
  { id: 'crime', label: 'מתח ופשע' },
  { id: 'anime', label: 'אנימה' },
  { id: 'docu', label: 'דוקו' },
  { id: 'sporttv', label: 'ספורט בטלוויזיה' },
];

export const MUSIC: Option[] = [
  { id: 'indie', label: 'אינדי' },
  { id: 'pop', label: 'פופ' },
  { id: 'rock', label: 'רוק' },
  { id: 'mizrahi', label: 'מזרחית' },
  { id: 'hiphop', label: 'היפ הופ' },
  { id: 'electronic', label: 'אלקטרוני' },
  { id: 'classical', label: 'קלאסית' },
  { id: 'silence', label: 'שקט מוחלט' },
];

export const WEEKENDS: { id: Weekend; label: string }[] = [
  { id: 'trips', label: '🌄 טיול מוקדם בבוקר' },
  { id: 'parties', label: '🎉 יציאות עד השעות הקטנות' },
  { id: 'couch', label: '🛋️ פיג׳מה ונטפליקס' },
  { id: 'family', label: '🍲 ארוחות משפחה' },
  { id: 'mixed', label: '🔀 קצת מהכל' },
];

/**
 * Behavioral anchoring: each habit is asked as an everyday scenario.
 * Option i maps to scale value i + 1. `levels` are short labels used on cards.
 */
export interface ScaleQuestion<K extends string> {
  key: K;
  topic: string;
  question: string;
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
    topic: 'אירוח',
    question: 'באיזו תדירות נוח לך לארח אורחים בבית?',
    options: ['אני מעדיף/ה בית בלי אורחים', 'כמה פעמים בחודש מספיק לי', 'בערך פעם בשבוע נוח לי', 'שתיים-שלוש פעמים בשבוע זה בסדר', 'נוח לי עם אורחים כמעט כל יום'],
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
