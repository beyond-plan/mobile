/**
 * Expenses paid in another currency (supabase/migrations/20261213000000_expense_foreign_currency.sql).
 * The person types what they paid and the exchange rate they got; the trip-currency amount is worked
 * out once and stored, so a later change in the market never moves old expenses. No rate service is
 * used: the rate is whatever the person's card or exchange gave them.
 */
import { currencyExponent, formatMoney, parseAmountToMinor } from '@/lib/money';

export type ForeignInput = { currency: string; /** Trip-currency units for 1 unit of `currency`, as typed. */ rate: string };

export const MAX_RATE_DECIMALS = 6;

/** The rate as a number; null unless it's a plain positive number with at most six decimals. */
export function parseRate(text: string): number | null {
  const t = text.trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!match || (match[2] ?? '').length > MAX_RATE_DECIMALS) return null;
  const n = Number(t);
  return n > 0 && Number.isFinite(n) ? n : null;
}

/**
 * What a foreign amount comes to in the trip's currency, in minor units. Null when either typed value
 * isn't usable, or the result rounds to nothing.
 */
export function convertToTripMinor(amountText: string, foreign: ForeignInput, tripCurrency: string): number | null {
  const originalMinor = parseAmountToMinor(amountText, foreign.currency);
  const rate = parseRate(foreign.rate);
  if (originalMinor === null || originalMinor <= 0 || rate === null) return null;
  const major = (originalMinor / 10 ** currencyExponent(foreign.currency)) * rate;
  const minor = Math.round(major * 10 ** currencyExponent(tripCurrency));
  return minor > 0 && Number.isSafeInteger(minor) ? minor : null;
}

/** "US$50 · 1 USD = 83.5 INR" for the expense lists. */
export function foreignSummary(e: { originalAmountMinor: number; originalCurrency: string; exchangeRate: number }, tripCurrency: string, locale: string): string {
  return `${formatMoney(e.originalAmountMinor, e.originalCurrency, locale)} · 1 ${e.originalCurrency} = ${e.exchangeRate} ${tripCurrency}`;
}
