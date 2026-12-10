/**
 * "Ready to go": the documents and things a traveller needs for a trip, grouped into sections. Each
 * traveller ticks their own items; everyone on the trip sees who has ticked what (never any file).
 *
 * Lists are general guidance, not legal advice. Visa and entry rules depend on the passport and change
 * often, so the visa section always points to the destination's official site.
 */
import { destinationCountry, destinationTags, type DestinationTag } from '@/data/destinations';

export type ReadinessItem = { key: string; label: string; hint?: string };
export type ReadinessSection = { id: string; title: string; subtitle?: string; items: ReadinessItem[] };
export type OfficialSource = { label: string; url: string | null };
export type ReadinessList = { sections: ReadinessSection[]; source: OfficialSource };

export const SCHENGEN = new Set([
  'Austria', 'Belgium', 'Croatia', 'Czech Republic', 'Denmark', 'Finland', 'France', 'Germany', 'Greece', 'Hungary',
  'Iceland', 'Italy', 'Netherlands', 'Norway', 'Poland', 'Portugal', 'Spain', 'Sweden', 'Switzerland',
]);

/** Countries where a visa application usually needs a full set of supporting papers. */
const VISA_HEAVY = new Set([
  'United States', 'United Kingdom', 'Canada', 'Australia', 'New Zealand', 'Japan', 'South Korea', 'China', 'Ireland', 'Israel',
]);

const OFFICIAL: Record<string, OfficialSource> = {
  Schengen: { label: 'EU visa policy', url: 'https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en' },
  'United States': { label: 'US visas (State Department)', url: 'https://travel.state.gov/content/travel/en/us-visas.html' },
  'United Kingdom': { label: 'Check if you need a UK visa', url: 'https://www.gov.uk/check-uk-visa' },
  Canada: { label: 'Visit Canada (IRCC)', url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html' },
  Australia: { label: 'Visa finder (Home Affairs)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-finder' },
  Japan: { label: 'Visas for Japan (MOFA)', url: 'https://www.mofa.go.jp/j_info/visit/visa/index.html' },
  Singapore: { label: 'Entering Singapore (ICA)', url: 'https://www.ica.gov.sg/enter-transit-depart/entering-singapore' },
  Thailand: { label: 'Thailand e-Visa', url: 'https://www.thaievisa.go.th' },
  Vietnam: { label: 'Vietnam e-Visa', url: 'https://evisa.gov.vn' },
  'Sri Lanka': { label: 'Sri Lanka ETA', url: 'https://www.eta.gov.lk' },
  Turkey: { label: 'Turkey e-Visa', url: 'https://www.evisa.gov.tr' },
  Egypt: { label: 'Egypt e-Visa', url: 'https://visa2egypt.gov.eg' },
  India: { label: 'Indian e-Visa (for foreign visitors)', url: 'https://indianvisaonline.gov.in/evisa/' },
};

/** Indian places where visitors usually need a permit as well as a ticket. */
const PERMIT_PLACES = new Set(['Itanagar', 'Tawang', 'Aizawl', 'Kohima', 'Imphal', 'Kavaratti']);

const item = (key: string, label: string, hint?: string): ReadinessItem => ({ key, label, hint });

/**
 * What is specific to getting into a country, in place of the general "arrival card" line. Written from
 * general knowledge of how entry works in 2026; rules change often, so every list still sends people to the
 * official site. Which of these applies to someone also depends on their passport, which we don't ask for.
 */
const ENTRY_BY_COUNTRY: Record<string, ReadinessItem[]> = {
  Thailand: [item('entry-thailand', 'Thailand Digital Arrival Card', 'Fill it in online a few days before you land. Immigration asks for the QR code.')],
  Singapore: [item('entry-singapore', 'SG Arrival Card', 'Submit it online within 3 days before you arrive.')],
  Malaysia: [item('entry-malaysia', 'Malaysia Digital Arrival Card (MDAC)', 'Submit it online within 3 days before you arrive.')],
  Japan: [item('entry-japan', 'Visit Japan Web (optional)', 'Register immigration and customs on your phone beforehand to move through arrival faster.')],
  Indonesia: [item('entry-indonesia', 'Visa on arrival or e-visa, and the Bali tourist levy', 'Many visitors can get a visa on arrival or apply online. Bali also charges a one-time tourist levy.')],
  Maldives: [item('entry-maldives', 'Traveller declaration', 'Complete the online declaration shortly before you fly, and keep your stay booking confirmation ready.')],
  'Sri Lanka': [item('entry-sri-lanka', 'Electronic Travel Authorisation (ETA)', 'Apply online before you fly.')],
  Vietnam: [item('entry-vietnam', 'e-Visa', 'Apply on the official site before you fly and print the approval.')],
  Cambodia: [item('entry-cambodia', 'e-Visa or visa on arrival', 'Check which applies to your passport. Keep a passport photo handy.')],
  Laos: [item('entry-laos', 'e-Visa or visa on arrival', 'Check which applies to your passport. Keep a passport photo handy.')],
  Philippines: [item('entry-philippines', 'eTravel registration', 'Complete the online form within 72 hours before you arrive.')],
  Turkey: [item('entry-turkey', 'e-Visa, if your passport needs one', 'Check on the official site. Apply only through it.')],
  Egypt: [item('entry-egypt', 'e-Visa or visa on arrival', 'Check which applies to your passport.')],
  'United Arab Emirates': [item('entry-uae', 'Visa, arranged in advance if needed', 'Rules depend on your passport. Keep your return ticket and hotel booking ready to show.')],
  Qatar: [item('entry-qatar', 'Visa or visa-free entry', 'Check what your passport needs. Hayya or similar registration may apply.')],
  Oman: [item('entry-oman', 'e-Visa, if needed', 'Check on the official site what your passport needs.')],
  Jordan: [item('entry-jordan', 'Visa on arrival or Jordan Pass', 'The Jordan Pass can cover the visa fee and many sites if you stay long enough.')],
  'United Kingdom': [item('entry-uk', 'UK visa or ETA', 'Check on the official site whether you need a visa or an Electronic Travel Authorisation.')],
  'United States': [item('entry-us', 'US visa, or ESTA if your country qualifies', 'Most visitors need a visa with an interview, so book the appointment early.')],
  Canada: [item('entry-canada', 'Canada visa or eTA', 'Check on the official site which one you need.')],
  Australia: [item('entry-australia', 'Australia visa or ETA', 'Check on the official site which one you need.')],
  'New Zealand': [item('entry-new-zealand', 'New Zealand visa or NZeTA', 'Check on the official site which one you need.')],
  'South Korea': [item('entry-south-korea', 'Visa or K-ETA, if needed', 'Check on the official site what your passport needs.')],
  Nepal: [item('entry-nepal', 'Visa on arrival or online visa', 'Indian citizens do not need a visa. Others usually get one on arrival or apply online.')],
  Bhutan: [item('entry-bhutan', 'Entry permit and daily fee', 'Visitors need a permit and pay a Sustainable Development Fee per night. The amount differs for Indian and other visitors.')],
};

function identitySection(domestic: boolean): ReadinessSection {
  return domestic
    ? {
        id: 'identity',
        title: 'ID and tickets',
        subtitle: 'Keep these where you can reach them quickly.',
        items: [
          item('photo-id', 'Photo ID', 'Aadhaar, passport, driving licence or voter ID. Foreign visitors: passport and visa.'),
          item('tickets', 'Tickets', 'Flight, train or bus. Save a screenshot in case there is no signal.'),
          item('stay-booking', 'Stay confirmation', 'Hotel or homestay booking and the host’s phone number.'),
        ],
      }
    : {
        id: 'identity',
        title: 'Passport and tickets',
        subtitle: 'Keep these where you can reach them quickly.',
        items: [
          item('passport-valid', 'Passport valid for 6+ months', 'Most countries want at least six months left after you return, and blank pages.'),
          item('passport-copy', 'Passport copies', 'A photo on your phone and a printed copy, kept apart from the passport.'),
          item('tickets', 'Return or onward tickets', 'Immigration may ask to see them.'),
          item('stay-booking', 'Stay bookings', 'Hotel confirmations with the address in the local spelling.'),
        ],
      };
}

function visaSection(country: string, destination: string, domestic: boolean): { section: ReadinessSection | null; source: OfficialSource } {
  const note = 'Visa and entry rules depend on your passport and change often. Always confirm on the official site.';
  if (domestic) {
    if (PERMIT_PLACES.has(destination)) {
      return {
        section: {
          id: 'entry',
          title: 'Permits',
          subtitle: 'Some places in India need a permit in advance. Rules change, so confirm with the state’s official site.',
          items: [
            item('permit', 'Entry permit (if needed)', 'For example an Inner Line Permit or a protected-area permit, depending on the place and your nationality.'),
            item('permit-copies', 'Permit printout and ID copies', 'Checkposts may ask for them.'),
          ],
        },
        source: { label: 'Check the state government’s official site', url: null },
      };
    }
    return { section: null, source: { label: 'Official source', url: null } };
  }
  const source = SCHENGEN.has(country) ? OFFICIAL.Schengen : (OFFICIAL[country] ?? { label: `Official immigration site for ${country}`, url: null });
  const entry: ReadinessItem[] = [
    item('visa', 'Visa or e-visa, if you need one', note),
    ...(ENTRY_BY_COUNTRY[country] ?? [item('arrival-card', 'Arrival card or travel authorisation', 'Some countries want an online arrival card or an authorisation (like an ETA) before you fly.')]),
  ];
  if (SCHENGEN.has(country) || VISA_HEAVY.has(country)) {
    entry.push(
      item('visa-photos', 'Passport-size photos', 'In the size and background the embassy asks for.'),
      item('visa-bank', 'Bank statements', 'Usually the last 3 to 6 months.'),
      item('visa-itinerary', 'Day-by-day plan and bookings', 'Flight and stay bookings, or a plan the embassy accepts.'),
      item('visa-insurance', 'Travel insurance certificate', SCHENGEN.has(country) ? 'Schengen visas require medical cover for the whole stay.' : 'Often asked for with the application.'),
      item('visa-employment', 'Work or study proof', 'Employer letter, recent payslips, or enrolment letter.'),
    );
  }
  return {
    section: { id: 'entry', title: 'Visa and entry', subtitle: note, items: entry },
    source,
  };
}

function moneySection(domestic: boolean): ReadinessSection {
  return domestic
    ? {
        id: 'money',
        title: 'Money and insurance',
        items: [
          item('cash-upi', 'UPI, cards and some cash', 'Small towns and hill roads can be cash-only.'),
          item('insurance', 'Travel or health insurance', 'Optional but useful, especially for treks and long drives.'),
        ],
      }
    : {
        id: 'money',
        title: 'Money and insurance',
        items: [
          item('insurance', 'Travel insurance', 'Medical cover, trip cancellation and lost baggage.'),
          item('forex', 'Foreign currency or a travel card', 'Carry a mix: some cash plus a card.'),
          item('bank-notice', 'Cards enabled for international use', 'Check limits and tell your bank if needed.'),
        ],
      };
}

const HEALTH: ReadinessSection = {
  id: 'health',
  title: 'Health and safety',
  items: [
    item('medicines', 'Regular medicines and prescriptions', 'Keep them in your hand luggage, in the original packaging.'),
    item('first-aid', 'Basic first-aid kit', 'Pain relief, stomach medicine, plasters and rehydration salts.'),
    item('emergency-contacts', 'Emergency contacts saved', 'Someone at home, plus your embassy or hotel.'),
  ],
};

const CARRY_BASE: ReadinessItem[] = [
  item('carry-chargers', 'Phone charger and cables'),
  item('carry-power-bank', 'Power bank', 'In hand luggage. Airlines don’t allow it in checked bags.'),
  item('carry-toiletries', 'Toiletries'),
  item('carry-clothes', 'Clothes for each day, plus one spare'),
  item('carry-footwear', 'Comfortable walking shoes'),
];

const CARRY_BY_TAG: Record<DestinationTag, ReadinessItem[]> = {
  beach: [
    item('carry-swimwear', 'Swimwear and a quick-dry towel'),
    item('carry-sunscreen', 'Sunscreen and sunglasses'),
    item('carry-flipflops', 'Slippers or sandals'),
  ],
  hills: [
    item('carry-layers', 'Warm layers and a rain jacket', 'Mountain weather turns fast, even in summer.'),
    item('carry-grip-shoes', 'Shoes with good grip'),
    item('carry-motion', 'Motion-sickness tablets', 'For winding roads.'),
  ],
  snow: [
    item('carry-thermals', 'Thermals, gloves, cap and scarf'),
    item('carry-lip-balm', 'Lip balm and moisturiser', 'Cold air is very drying.'),
    item('carry-snow-boots', 'Waterproof, grippy boots'),
  ],
  desert: [
    item('carry-sun-protection', 'Hat, scarf and sunscreen'),
    item('carry-water', 'Reusable water bottle'),
    item('carry-light-layer', 'A warm layer for cold nights'),
  ],
  temples: [
    item('carry-modest', 'Modest clothes', 'Shoulders and knees covered for temples and mosques.'),
    item('carry-socks', 'Socks and shoes that are easy to take off'),
  ],
  city: [
    item('carry-daybag', 'A small day bag'),
    item('carry-umbrella', 'Compact umbrella or rain jacket'),
  ],
};

function carrySection(tags: readonly DestinationTag[], domestic: boolean): ReadinessSection {
  const items = [...CARRY_BASE];
  if (!domestic) items.push(item('carry-adapter', 'Travel plug adapter', 'Check the socket type for your destination.'));
  for (const tag of tags) items.push(...CARRY_BY_TAG[tag]);
  return { id: 'carry', title: 'Things to carry', subtitle: 'A starting point. Add your own in the trip checklist.', items };
}

/** The sections for a destination. Places we don't know get the general international list. */
export function readinessList(destination: string): ReadinessList {
  return buildReadinessList(destination, destinationCountry(destination), destinationTags(destination));
}

/** The same, from what is known about the place (country and kind of place). */
export function buildReadinessList(destination: string, country: string | null, tags: readonly DestinationTag[]): ReadinessList {
  const domestic = country === 'India';
  const { section: entry, source } = visaSection(country ?? 'the destination', destination, domestic);
  const sections = [identitySection(domestic), ...(entry ? [entry] : []), moneySection(domestic), HEALTH, carrySection(tags.length ? tags : ['city'], domestic)];
  return { sections, source };
}

export function readinessItemCount(list: ReadinessList): number {
  return list.sections.reduce((n, s) => n + s.items.length, 0);
}
