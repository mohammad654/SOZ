/**
 * Dates, numbers and prices through Intl, in the locale of the active language. Money is never
 * calculated here: the server sends the amount and the browser only shows it (§9).
 */

/** Dates are shown in Dutch time, whatever the browser's own zone is (§13). */
const DUTCH_ZONE = 'Europe/Amsterdam';

export function formatMoney(amount: string | number | null | undefined, locale: string): string {
  if (amount === null || amount === undefined || amount === '') {
    return '';
  }
  const value = typeof amount === 'string' ? Number(amount) : amount;
  if (Number.isNaN(value)) {
    return '';
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** The day, the month and the year, as every screen shows them. */
const DAY_PARTS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: DUTCH_ZONE,
};

/** An empty or unreadable moment is shown as nothing at all, never as "Invalid Date". */
function readMoment(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined, locale: string): string {
  const date = readMoment(value);
  return date ? new Intl.DateTimeFormat(locale, DAY_PARTS).format(date) : '';
}

export function formatDateTime(value: string | null | undefined, locale: string): string {
  const date = readMoment(value);
  if (!date) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, {
    ...DAY_PARTS,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Only the clock time of a moment, for the line under the day it belongs to. */
export function formatTime(value: string | null | undefined, locale: string): string {
  const date = readMoment(value);
  if (!date) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: DUTCH_ZONE,
  }).format(date);
}

/** Wraps text in a first-strong isolate, so its own direction stays inside it. */
export function isolateText(value: string | null | undefined): string {
  return value ? `\u2068${value}\u2069` : '';
}

export function formatRating(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, locale: string): string {
  if (value === null || value === undefined) {
    return '';
  }
  return new Intl.NumberFormat(locale).format(value);
}
