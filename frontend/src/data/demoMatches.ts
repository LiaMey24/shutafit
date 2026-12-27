import type { Match, Message } from '../types';

const H = 3_600_000;
const D = 24 * H;
const MIN = 60_000;

/** A message time: `ago` minutes before now, or a local clock time `daysAgo` calendar days back. */
type At = { ago: number } | { daysAgo: number; h: number; m: number };
type Line = [from: 'me' | 'them', text: string, at: At];

const at = (now: number, a: At): number => {
  if ('ago' in a) return now - a.ago * MIN;
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - a.daysAgo, a.h, a.m).getTime();
};

const LONG =
  'מה שחשוב לי בדירה משותפת: שקט אחרי עשר בלילה, מטבח נקי, ושיחה קצרה בתחילת כל חודש על הוצאות. ' +
  'בסופי שבוע אני אוהבת לארח חברות לארוחת ערב, אבל תמיד מעדכנת מראש. מה לגבי אצלך? ' +
  'ועוד דבר קטן: יש לי חתולה בשם פיתה, שמחה שתכירי אותה לפני שמחליטים 🙂';

/**
 * Offline demo matches with a realistic spread of ages, with and without conversations, so the New badge
 * (48 hours), the tabs, the date labels, the Chats list (today / yesterday / weekday / older date) and every sort
 * order can be reviewed. Match times are relative to `now`; conversation times are real local clock times.
 * Not in the database; the profiles d21+ exist only offline (see seedProfiles.ts).
 *
 *  id   match age   conversation (last message)       new (< 48 h)
 *  d21  3 hours     none                              yes
 *  d22  30 hours    none                              yes ("Yesterday")
 *  d9   46 hours    yes, last message just now        yes (talking does not change it)
 *  d16  3 days      yes, last message yesterday       no
 *  d1   5 days      yes, 3 days ago, short messages   no
 *  d7   12 days     yes, a week+ ago, a long message  no
 *  d17  45 days     none                              no
 *  d23  200 days    yes, months ago                   no
 */
const SPEC: { id: string; ageMs: number; chat?: Line[] }[] = [
  { id: 'd21', ageMs: 3 * H },
  { id: 'd22', ageMs: 30 * H },
  {
    id: 'd9',
    ageMs: 46 * H,
    chat: [
      ['them', 'היי! ראיתי שאנחנו מתאימים, איזה כיף', { daysAgo: 1, h: 19, m: 5 }],
      ['me', 'היי! גם אני שמחה 😊 מתי נוח לך לדבר?', { daysAgo: 1, h: 19, m: 12 }],
      ['them', 'מחר בערב? אני יוצאת מהעבודה בשש', { daysAgo: 1, h: 19, m: 20 }],
      ['me', 'מצוין, נדבר בשבע', { ago: 14 }],
    ],
  },
  {
    id: 'd16',
    ageMs: 3 * D,
    chat: [
      ['them', 'שלום! אני אביב, אדריכל. נשמע שיש לנו הרבה במשותף', { daysAgo: 1, h: 21, m: 2 }],
      ['me', 'היי אביב, נעים מאוד', { daysAgo: 1, h: 21, m: 10 }],
    ],
  },
  {
    id: 'd1',
    ageMs: 5 * D,
    chat: [
      ['me', 'היי נועה, מה שלומך?', { daysAgo: 3, h: 10, m: 15 }],
      ['them', 'מעולה, תודה! את מחפשת דירה באזור תל אביב?', { daysAgo: 3, h: 12, m: 40 }],
      ['me', 'כן, בעיקר מרכז העיר', { daysAgo: 3, h: 12, m: 52 }],
    ],
  },
  {
    id: 'd7',
    ageMs: 12 * D,
    chat: [
      ['them', 'שלום, אשמח להכיר', { daysAgo: 11, h: 9, m: 30 }],
      ['me', 'נשמע טוב, בואי נקבע קפה', { daysAgo: 11, h: 14, m: 5 }],
      ['them', LONG, { daysAgo: 9, h: 20, m: 45 }],
    ],
  },
  { id: 'd17', ageMs: 45 * D },
  {
    id: 'd23',
    ageMs: 200 * D,
    chat: [['them', 'היי, עדיין מחפשת?', { daysAgo: 190, h: 18, m: 30 }]],
  },
];

export function demoMatches(now: number = Date.now()): { matches: Match[]; messages: Record<string, Message[]> } {
  const matches: Match[] = SPEC.map((s) => ({ profileId: s.id, createdAt: now - s.ageMs }));
  const messages: Record<string, Message[]> = {};
  for (const s of SPEC) {
    if (!s.chat) continue;
    const created = now - s.ageMs;
    let prev = created;
    messages[s.id] = s.chat.map(([who, text, when], i) => {
      // Always after the match and after the previous message, in order.
      const ts = Math.max(at(now, when), prev + MIN);
      prev = ts;
      return { id: `demo-${s.id}-${i}`, from: who === 'me' ? 'me' : s.id, text, ts };
    });
  }
  return { matches, messages };
}
