/**
 * Money in shekels, formatted for the interface language ("₪3,200" in English, "3,200 ₪" in Hebrew). Whole shekels only.
 * The stored amount is always a plain number; only its presentation changes with the language.
 */
export function formatShekel(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 }).format(amount);
}
