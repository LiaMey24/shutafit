/** Move-in month helpers. A month is stored as "YYYY-MM"; filters use months from now (0 = this month). */
const pad = (n: number) => String(n).padStart(2, '0');

export function monthKey(offset: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth() + offset, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/**
 * The month a profile still means: a "YYYY-MM" from this month on. A month that has passed (or anything malformed)
 * is undefined, which is "flexible". Applied when a profile is loaded and saved, so the form, the cards and other
 * people agree.
 */
export function currentMoveIn(key: unknown, from = new Date()): string | undefined {
  return typeof key === 'string' && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(key) && key >= monthKey(0, from) ? key : undefined;
}

/** Months from `from` to a "YYYY-MM" key; past months clamp to 0 ("ready now"). */
export function monthsFromNow(key: string, from = new Date()): number {
  const [y, m] = key.split('-').map(Number);
  return Math.max(0, (y - from.getFullYear()) * 12 + (m - 1 - from.getMonth()));
}

/** "Jan 2027" / "ינו׳ 2027": a full year, because a two-digit year next to a month reads like a day of the month ("Jan 27"). */
export function monthLabel(key: string, locale = 'he-IL'): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(locale, { month: 'short', year: 'numeric' });
}
