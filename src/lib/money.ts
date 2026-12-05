/**
 * Money display helpers. Amounts are integer minor units plus an ISO 4217 currency (approved model).
 * The locale is supplied by the caller (fixtures use en-IN to match the reference grouping, e.g.
 * ₹1,32,500); production locale selection is decided with F7.
 */

/**
 * Fixed ISO 4217 exponents for every currency the app offers. Stored amounts depend on this number,
 * and phones and browsers don't all report the same one through Intl (e.g. for IDR or ISK), so two
 * travellers must never get it from their own device.
 */
const EXPONENTS: Record<string, number> = {
  AED: 2, AUD: 2, CAD: 2, CHF: 2, CNY: 2, DKK: 2, EGP: 2, EUR: 2, GBP: 2, HKD: 2, IDR: 2, INR: 2, ISK: 0, JPY: 0, KRW: 0, LKR: 2,
  MAD: 2, MVR: 2, MYR: 2, NOK: 2, NPR: 2, NZD: 2, PHP: 2, QAR: 2, SAR: 2, SEK: 2, SGD: 2, THB: 2, TRY: 2, USD: 2, VND: 0, ZAR: 2,
};

/** Minor-unit exponent for a currency (JPY 0, INR/USD 2, KWD 3). Others come from Intl. */
export function currencyExponent(currency: string): number {
  if (currency in EXPONENTS) return EXPONENTS[currency];
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Formats minor units for display. Whole amounts are shown without decimals, as in the references. */
export function formatMoney(amountMinor: number, currency: string, locale: string): string {
  const exponent = currencyExponent(currency);
  const major = amountMinor / 10 ** exponent;
  const whole = Number.isInteger(major);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : exponent,
    maximumFractionDigits: whole ? 0 : exponent,
  }).format(major);
}

/** Typed amount such as "1500" or "1500.50" → minor units. Null for anything else (signs, letters, "1e3"). */
export function parseAmountToMinor(text: string, currency: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 10 ** currencyExponent(currency));
}

/** Minor units → the plain text an amount field shows when editing, e.g. 150050 INR → "1500.50", 150000 → "1500". */
export function formatAmountInput(amountMinor: number, currency: string): string {
  const exponent = currencyExponent(currency);
  const factor = 10 ** exponent;
  return amountMinor % factor === 0 ? String(amountMinor / factor) : (amountMinor / factor).toFixed(exponent);
}

/**
 * Whole-number percentage of part ÷ total, rounded DOWN (so "spent" never overstates; matches every
 * reference value, e.g. 1,32,500 / 2,40,000 → 55%). Returns 0 when total is 0. Not clamped: callers
 * decide how to show values over 100%. The production rounding rule is confirmed with F7.
 */
export function percentFloor(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.floor((part / total) * 100);
}

/** Said under a total across trips: amounts in different currencies aren't added together. */
export function excludedTripsNote(count: number): string {
  return `${count} ${count === 1 ? 'trip' : 'trips'} in another currency not included.`;
}
