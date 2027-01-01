import { AREAS_EN, HOODS_EN } from './areasEn';

/**
 * Area ids, as stored in `filters.areas` and `profiles.areas`:
 * a city (`tlv`), a neighborhood (`tlv:פלורנטין`), or text the user typed freely.
 */
export interface City {
  id: string;
  label: string;
  hoods: string[];
}

export const CITIES: City[] = [
  { id: 'tlv', label: 'תל אביב', hoods: ['הצפון הישן', 'הצפון החדש', 'לב העיר', 'כרם התימנים', 'נווה צדק', 'פלורנטין', 'יפו', 'רמת אביב', 'נווה שאנן', 'יד אליהו', 'בבלי', 'מונטיפיורי'] },
  { id: 'ramatgan', label: 'רמת גן / גבעתיים', hoods: ['בורוכוב', 'מרום נווה', 'תל בנימין', 'רמת חן', 'נחלת גנים', 'הגפן', 'רמת עמידר'] },
  { id: 'jlm', label: 'ירושלים', hoods: ['רחביה', 'נחלאות', 'קטמון', 'בקעה', 'המושבה הגרמנית', 'בית הכרם', 'קריית יובל', 'גבעה צרפתית', 'עין כרם', 'ארנונה', 'פסגת זאב', 'מרכז העיר'] },
  { id: 'haifa', label: 'חיפה', hoods: ['הדר', 'כרמל צרפתי', 'מרכז הכרמל', 'אחוזה', 'נווה שאנן', 'רמת אלון', 'בת גלים', 'המושבה הגרמנית', 'זיו'] },
  { id: 'beersheva', label: 'באר שבע', hoods: ['שכונה ב׳', 'שכונה ג׳', 'שכונה ד׳', 'העיר העתיקה', 'רמות', 'נווה זאב'] },
  { id: 'herzliya', label: 'הרצליה', hoods: ['הרצליה פיתוח', 'נווה עמל', 'מרכז העיר', 'הרצליה ב׳', 'נוף ים'] },
  { id: 'rishon', label: 'ראשון לציון', hoods: ['מרכז העיר', 'נחלת יהודה', 'רמת אליהו', 'נווה ים', 'קריית ראשון'] },
  { id: 'petahtikva', label: 'פתח תקווה', hoods: ['אם המושבות', 'כפר גנים', 'הדר המושבות', 'מרכז העיר', 'נווה גן'] },
  { id: 'netanya', label: 'נתניה', hoods: ['מרכז העיר', 'עיר ימים', 'קריית השרון', 'נאות גנים'] },
  { id: 'holon', label: 'חולון', hoods: ['קריית שרת', 'נאות רחל', 'תל גיבורים', 'ח-300'] },
  { id: 'batyam', label: 'בת ים', hoods: ['רמת הנשיא', 'עמידר', 'מרכז העיר'] },
  { id: 'rehovot', label: 'רחובות', hoods: ['מרכז העיר', 'רחובות ההולנדית', 'שעריים'] },
  { id: 'raanana', label: 'רעננה', hoods: [] },
  { id: 'kfarsaba', label: 'כפר סבא', hoods: [] },
  { id: 'hodhasharon', label: 'הוד השרון', hoods: [] },
  { id: 'modiin', label: 'מודיעין', hoods: [] },
  { id: 'ashdod', label: 'אשדוד', hoods: [] },
  { id: 'ashkelon', label: 'אשקלון', hoods: [] },
  { id: 'eilat', label: 'אילת', hoods: [] },
];

export interface AreaOption {
  id: string;
  label: string;
  /** English name. */
  en: string;
}

/** Every city and neighborhood that can be picked from the list. */
export const ALL_AREAS: AreaOption[] = CITIES.flatMap((c) => [
  { id: c.id, label: c.label, en: AREAS_EN[c.id] },
  ...c.hoods.map((h) => ({ id: `${c.id}:${h}`, label: `${h}, ${c.label}`, en: `${HOODS_EN[h]}, ${AREAS_EN[c.id]}` })),
]);

const BY_ID = new Map(ALL_AREAS.map((a) => [a.id, a]));

/** Name of an area in the interface language; typed text is shown as it was typed. */
export function areaLabel(id: string, lang: 'he' | 'en' = 'he'): string {
  const area = BY_ID.get(id);
  if (!area) return id;
  return lang === 'en' ? area.en : area.label;
}

export const MAX_AREA_LENGTH = 30;
/** How many areas a profile holds; the server refuses more. */
export const MAX_AREAS = 200;

/** Typed text in the spelling of the list: one space between words, and a Hebrew geresh. ":" is kept for ids. */
const clean = (text: string) => text.replace(/:/g, ' ').replace(/['’`]/g, '׳').replace(/\s+/g, ' ').trim();

/** The id for typed text: the listed area with that name (in either language), otherwise the text itself. */
export function toAreaId(text: string): string {
  const t = clean(text).slice(0, MAX_AREA_LENGTH).trim();
  return ALL_AREAS.find((a) => a.label === t || a.en.toLowerCase() === t.toLowerCase())?.id ?? t;
}

/** Listed areas whose name (in one of the languages) contains every typed word; cities come before neighborhoods. */
export function searchAreas(query: string, selected: string[], limit = 8): AreaOption[] {
  const words = clean(query).toLowerCase().split(/[\s,/־–-]+/).filter(Boolean);
  if (!words.length) return [];
  return ALL_AREAS.filter((a) => !selected.includes(a.id) && [a.label, a.en.toLowerCase()].some((name) => words.every((w) => name.includes(w))))
    .sort((a, b) => Number(a.id.includes(':')) - Number(b.id.includes(':')))
    .slice(0, limit);
}

/** The city of a neighborhood id; any other id is returned as is. */
export const cityOf = (id: string) => id.split(':')[0];

/** A whole city overlaps each of its neighborhoods; two different neighborhoods don't overlap. */
export const areasOverlap = (a: string, b: string) => a === b || a === cityOf(b) || b === cityOf(a);
