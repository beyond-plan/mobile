/**
 * A small curated currency list, not a full ISO 4217 picker — enough to cover this app's existing
 * sample data (INR) plus a few common others, with the user always able to override the default.
 *
 * `defaultCurrencyForLocale` maps a stored profile locale (e.g. 'en-IN', the exact BCP-47
 * language-REGION shape already used throughout this app — see src/lib/dateFormat.ts/money.ts) to a
 * currency via a short hand-maintained table. There is no built-in Intl API for locale→currency, and
 * there is no DEVICE-locale detection anywhere in this app yet (profiles.locale's own column comment
 * already calls "null = fall back to device locale" an open, unimplemented default) — adding that
 * would need a new dependency (e.g. expo-localization), which has not been added or requested here.
 * This resolves only from the already-stored `profiles.locale` column; an unset or unmapped locale
 * falls back to 'INR', matching every existing trip in the app.
 */
export type CurrencyOption = { key: string; label: string; symbol: string };

export const CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { key: 'INR', label: 'INR', symbol: '₹' },
  { key: 'USD', label: 'USD', symbol: '$' },
  { key: 'EUR', label: 'EUR', symbol: '€' },
  { key: 'GBP', label: 'GBP', symbol: '£' },
  { key: 'AED', label: 'AED', symbol: 'AED' },
];

export const DEFAULT_CURRENCY = 'INR';

const REGION_CURRENCY: Record<string, string> = {
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
  AE: 'AED',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
};

/** Pure. `locale` is a 'language-REGION' string (e.g. 'en-IN'); malformed/unmapped values fall back. */
export function defaultCurrencyForLocale(locale: string | null): string {
  const region = locale?.split('-')[1]?.toUpperCase();
  return (region && REGION_CURRENCY[region]) || DEFAULT_CURRENCY;
}
