/**
 * Entry rules by passport and destination country, for the hints on a trip's Documents screen
 * (docs/product/visa-hints-scope.md).
 *
 * HOW THIS TABLE IS KEPT HONEST
 *  - A row is shown to people only when `verified` is true AND `checkedOn` is a date: a person has compared it with
 *    the official `source` page and written down the day they did. A draft row (verified: false) is never shown.
 *  - A verified row older than 90 days hides its verdict and says it may be out of date.
 *  - Re-check every row each quarter, and whenever a rule changes in the news. The admin portal's Controls page has a
 *    switch that hides all hints at once.
 *
 * EVERY ROW BELOW IS A DRAFT written from general knowledge. None has been checked against its official source, so
 * none is shown yet. To publish a row: open its `source`, confirm kind, days and note, then set
 * `verified: true` and `checkedOn: 'YYYY-MM-DD'`.
 */
export type VisaKind = 'visa-free' | 'visa-on-arrival' | 'e-visa' | 'eta' | 'visa-required';

export type VisaRule = {
  /** The passport's country, as saved on the profile. */
  passport: string;
  /** The destination country, as in src/data/destinations.ts; 'Schengen area' covers every Schengen country. */
  destination: string;
  kind: VisaKind;
  /** For visa-free and visa-on-arrival: the usual longest stay, in days. */
  maxDays?: number;
  /** One short extra condition, shown after the verdict. */
  note?: string;
  /** The official page that was checked. */
  source: string;
  verified: boolean;
  /** 'YYYY-MM-DD': the day a person checked this row against the source. */
  checkedOn: string | null;
};

const IN = 'India';
const draft = (destination: string, kind: VisaKind, source: string, extra: Pick<VisaRule, 'maxDays' | 'note'> = {}): VisaRule => ({
  passport: IN,
  destination,
  kind,
  source,
  verified: false,
  checkedOn: null,
  ...extra,
});

export const VISA_RULES: readonly VisaRule[] = [
  draft('Thailand', 'visa-free', 'https://www.thaievisa.go.th', { maxDays: 60 }),
  draft('Nepal', 'visa-free', 'https://immigration.gov.np', { note: 'Carry your passport or voter ID.' }),
  draft('Bhutan', 'visa-required', 'https://www.tourism.gov.bt', { note: 'Indian citizens need an entry permit and pay a daily fee.' }),
  draft('Maldives', 'visa-free', 'https://immigration.gov.mv', { maxDays: 30, note: 'Keep your stay booking ready.' }),
  draft('Mauritius', 'visa-free', 'https://passport.govmu.org', { maxDays: 90 }),
  draft('Sri Lanka', 'eta', 'https://www.eta.gov.lk'),
  draft('Malaysia', 'visa-free', 'https://www.imi.gov.my', { maxDays: 30 }),
  draft('Indonesia', 'visa-on-arrival', 'https://molina.imigrasi.go.id', { maxDays: 30 }),
  draft('Vietnam', 'e-visa', 'https://evisa.gov.vn'),
  draft('Cambodia', 'e-visa', 'https://www.evisa.gov.kh'),
  draft('Singapore', 'visa-required', 'https://www.ica.gov.sg/enter-transit-depart/entering-singapore'),
  draft('Japan', 'visa-required', 'https://www.mofa.go.jp/j_info/visit/visa/index.html'),
  draft('South Korea', 'visa-required', 'https://www.visa.go.kr'),
  draft('Hong Kong', 'eta', 'https://www.immd.gov.hk', { note: 'Register online before you travel.' }),
  draft('United Arab Emirates', 'visa-required', 'https://icp.gov.ae'),
  draft('Qatar', 'visa-free', 'https://hukoomi.gov.qa', { maxDays: 30 }),
  draft('Oman', 'e-visa', 'https://evisa.rop.gov.om'),
  draft('Jordan', 'visa-on-arrival', 'https://www.jordanpass.jo'),
  draft('Turkey', 'e-visa', 'https://www.evisa.gov.tr', { note: 'Some travellers need a visa sticker instead. Check the official site.' }),
  draft('Egypt', 'e-visa', 'https://visa2egypt.gov.eg'),
  draft('Georgia', 'e-visa', 'https://www.evisa.gov.ge'),
  draft('Azerbaijan', 'e-visa', 'https://evisa.gov.az'),
  draft('United Kingdom', 'visa-required', 'https://www.gov.uk/check-uk-visa'),
  draft('United States', 'visa-required', 'https://travel.state.gov/content/travel/en/us-visas.html'),
  draft('Canada', 'visa-required', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html'),
  draft('Australia', 'visa-required', 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-finder'),
  draft('Schengen area', 'visa-required', 'https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en', {
    note: 'One Schengen visa covers the whole area, usually up to 90 days in any 180.',
  }),
];
