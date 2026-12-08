/**
 * French formatting for numbers, prices and dates (Intl, no hardcoded formats).
 * Invalid or missing values show as an em dash so tables never render "NaN".
 */

const LOCALE = 'fr-FR';
const EMPTY = '—';

const currencyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' });
const wholeCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const numberFormat = new Intl.NumberFormat(LOCALE);
const compactCurrencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const percentFormat = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });
const signedPercentFormat = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const ratingFormat = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * No-break space. French puts a space before : ; ? ! and inside « », and a
 * line must not break there, nor between a number and its unit.
 */
export const NBSP = '\u00A0';
const monthFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short', year: 'numeric' });

const toNumber = (value: unknown): number | null => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

const toDate = (value: unknown): Date | null => {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  // "2025-11-14" is a calendar day: read it in local time, not as UTC midnight,
  // which would show the day before anywhere west of UTC.
  const dateOnly = typeof value === 'string' ? DATE_ONLY.exec(value) : null;
  const date = dateOnly ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** 1216 -> "1 216,00 €"; `{ whole: true }` -> "1 216 €". */
export function formatCurrency(value: unknown, options: { whole?: boolean } = {}): string {
  const number = toNumber(value);
  if (number === null) return EMPTY;
  return (options.whole ? wholeCurrencyFormat : currencyFormat).format(number);
}

/** For axis ticks: 1500 -> "1,5 k €", 500 -> "500 €". */
export function formatCompactCurrency(value: unknown): string {
  const number = toNumber(value);
  return number === null ? EMPTY : compactCurrencyFormat.format(number);
}

/** 1216 -> "1 216". */
export function formatNumber(value: unknown): string {
  const number = toNumber(value);
  return number === null ? EMPTY : numberFormat.format(number);
}

/** 1 -> "1 jour", 3 -> "3 jours" (0 and 1 take the singular in French); the number and the word stay on one line. */
export function formatCount(count: number, one: string, many: string): string {
  return `${formatNumber(count)}${NBSP}${Math.abs(count) >= 2 ? many : one}`;
}

/** Supplier rating out of 5: 4.5 -> "4,5 / 5". */
export function formatRating(value: unknown): string {
  const number = toNumber(value);
  return number === null ? EMPTY : `${ratingFormat.format(number)}${NBSP}/${NBSP}5`;
}

/** 0.92 -> "92 %". */
export function formatPercent(ratio: unknown): string {
  const number = toNumber(ratio);
  return number === null ? EMPTY : percentFormat.format(number);
}

/** 0.064 -> "+6,4 %", -0.1 -> "-10 %", 0 -> "0 %". */
export function formatSignedPercent(ratio: unknown): string {
  const number = toNumber(ratio);
  return number === null ? EMPTY : signedPercentFormat.format(number);
}

/** "2025-11-14" -> "14 nov. 2025". */
export function formatDate(value: unknown): string {
  const date = toDate(value);
  return date === null ? EMPTY : dateFormat.format(date);
}

/** "2025-11-14" -> "nov. 2025". */
export function formatMonth(value: unknown): string {
  const date = toDate(value);
  return date === null ? EMPTY : monthFormat.format(date);
}

/** ISO date (YYYY-MM-DD) in local time, for <input type="date"> values and file names. */
export function toIsoDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}
