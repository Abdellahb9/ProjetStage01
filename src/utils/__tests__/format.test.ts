import {
  formatCompactCurrency,
  formatCount,
  formatCurrency,
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
  formatRating,
  formatSignedPercent,
  NBSP,
  toIsoDate,
} from '../format';

// Intl uses narrow no-break spaces in French; compare with plain spaces.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('format (fr-FR)', () => {
  it('formats prices in euros', () => {
    expect(plain(formatCurrency(1216))).toBe('1 216,00 €');
    expect(plain(formatCurrency('30'))).toBe('30,00 €');
    expect(plain(formatCurrency(8046.4, { whole: true }))).toBe('8 046 €');
  });

  it('formats compact prices for axis ticks', () => {
    expect(plain(formatCompactCurrency(500))).toBe('500 €');
    expect(plain(formatCompactCurrency(1500))).toBe('1,5 k €');
  });

  it('formats plain numbers and percentages', () => {
    expect(plain(formatNumber(12500))).toBe('12 500');
    expect(plain(formatPercent(0.92))).toBe('92 %');
    expect(plain(formatSignedPercent(0.064))).toBe('+6,4 %');
    expect(plain(formatSignedPercent(-0.1))).toBe('-10 %');
    expect(plain(formatSignedPercent(0))).toBe('0 %');
  });

  it('keeps counts and ratings on one line', () => {
    expect(formatCount(0, 'jour', 'jours')).toBe(`0${NBSP}jour`);
    expect(formatCount(1, 'jour', 'jours')).toBe(`1${NBSP}jour`);
    expect(plain(formatCount(1216, 'produit', 'produits'))).toBe('1 216 produits');
    expect(formatRating(4.5)).toBe(`4,5${NBSP}/${NBSP}5`);
    expect(formatRating('4')).toBe(`4,0${NBSP}/${NBSP}5`);
  });

  it('formats dates and months', () => {
    expect(formatDate('2025-11-14T10:00:00')).toBe('14 nov. 2025');
    // A date-only value is a calendar day, read in local time whatever the time zone.
    expect(formatDate('2025-11-14')).toBe('14 nov. 2025');
    expect(formatMonth(new Date(2025, 8, 3))).toBe('sept. 2025');
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('shows an em dash for missing or invalid values', () => {
    expect(formatCurrency(undefined)).toBe('—');
    expect(formatCurrency(Number.NaN)).toBe('—');
    expect(formatNumber('abc')).toBe('—');
    expect(formatDate('not a date')).toBe('—');
    expect(formatDate(null)).toBe('—');
    expect(formatRating(undefined)).toBe('—');
  });
});
