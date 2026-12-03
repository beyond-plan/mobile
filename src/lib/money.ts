/**
 * Money display helpers. Amounts are integer minor units plus an ISO 4217 currency (approved model).
 * The locale is supplied by the caller (fixtures use en-IN to match the reference grouping, e.g.
 * ₹1,32,500); production locale selection is decided with F7.
 */

/** Minor-unit exponent for a currency, from Intl (JPY 0, INR/USD 2, KWD 3). */
export function currencyExponent(currency: string): number {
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
