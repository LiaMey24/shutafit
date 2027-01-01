/**
 * The day the free swipes belong to: the calendar date in Israel (YYYY-MM-DD), so the limit resets
 * at Israeli midnight, in winter and summer time, wherever the device is.
 */
const israelDate = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });

export function swipeDate(now: Date = new Date()): string {
  const parts = Object.fromEntries(israelDate.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
