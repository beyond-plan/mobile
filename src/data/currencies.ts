/**
 * About thirty currencies of common travel countries, not a full ISO 4217 picker (user decision
 * 2026-12-05). The user can always override the default.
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
export type CurrencyOption = { key: string; label: string; symbol: string; name: string };

/** Most used first (these show before searching), then alphabetical by code. */
export const CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { key: 'INR', label: 'INR', symbol: '₹', name: 'Indian rupee' },
  { key: 'USD', label: 'USD', symbol: '$', name: 'US dollar' },
  { key: 'EUR', label: 'EUR', symbol: '€', name: 'Euro' },
  { key: 'GBP', label: 'GBP', symbol: '£', name: 'British pound' },
  { key: 'AED', label: 'AED', symbol: 'AED', name: 'UAE dirham' },
  { key: 'THB', label: 'THB', symbol: '฿', name: 'Thai baht' },
  { key: 'SGD', label: 'SGD', symbol: 'S$', name: 'Singapore dollar' },
  { key: 'JPY', label: 'JPY', symbol: '¥', name: 'Japanese yen' },
  { key: 'AUD', label: 'AUD', symbol: 'A$', name: 'Australian dollar' },
  { key: 'CAD', label: 'CAD', symbol: 'C$', name: 'Canadian dollar' },
  { key: 'CHF', label: 'CHF', symbol: 'CHF', name: 'Swiss franc' },
  { key: 'CNY', label: 'CNY', symbol: 'CN¥', name: 'Chinese yuan' },
  { key: 'DKK', label: 'DKK', symbol: 'kr', name: 'Danish krone' },
  { key: 'EGP', label: 'EGP', symbol: 'E£', name: 'Egyptian pound' },
  { key: 'HKD', label: 'HKD', symbol: 'HK$', name: 'Hong Kong dollar' },
  { key: 'IDR', label: 'IDR', symbol: 'Rp', name: 'Indonesian rupiah' },
  { key: 'ISK', label: 'ISK', symbol: 'kr', name: 'Icelandic krona' },
  { key: 'KRW', label: 'KRW', symbol: '₩', name: 'South Korean won' },
  { key: 'LKR', label: 'LKR', symbol: 'Rs', name: 'Sri Lankan rupee' },
  { key: 'MAD', label: 'MAD', symbol: 'MAD', name: 'Moroccan dirham' },
  { key: 'MVR', label: 'MVR', symbol: 'Rf', name: 'Maldivian rufiyaa' },
  { key: 'MYR', label: 'MYR', symbol: 'RM', name: 'Malaysian ringgit' },
  { key: 'NOK', label: 'NOK', symbol: 'kr', name: 'Norwegian krone' },
  { key: 'NPR', label: 'NPR', symbol: 'Rs', name: 'Nepalese rupee' },
  { key: 'NZD', label: 'NZD', symbol: 'NZ$', name: 'New Zealand dollar' },
  { key: 'PHP', label: 'PHP', symbol: '₱', name: 'Philippine peso' },
  { key: 'QAR', label: 'QAR', symbol: 'QAR', name: 'Qatari riyal' },
  { key: 'SAR', label: 'SAR', symbol: 'SAR', name: 'Saudi riyal' },
  { key: 'SEK', label: 'SEK', symbol: 'kr', name: 'Swedish krona' },
  { key: 'TRY', label: 'TRY', symbol: '₺', name: 'Turkish lira' },
  { key: 'VND', label: 'VND', symbol: '₫', name: 'Vietnamese dong' },
  { key: 'ZAR', label: 'ZAR', symbol: 'R', name: 'South African rand' },
];

/** How many show before anything is searched for. */
export const COMMON_CURRENCY_COUNT = 8;

/** "INR ₹"; just the code when the symbol is the code. */
export function currencyText(option: CurrencyOption): string {
  return option.symbol === option.label ? option.label : `${option.label} ${option.symbol}`;
}

/** Matches code or name; with nothing typed, the most used ones. */
export function searchCurrencies(query: string): readonly CurrencyOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return CURRENCY_OPTIONS.slice(0, COMMON_CURRENCY_COUNT);
  return CURRENCY_OPTIONS.filter((c) => c.key.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
}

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
