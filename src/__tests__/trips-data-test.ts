/**
 * Unit tests for src/data/trips.ts (validator + createTrip against a mocked Supabase client) and the
 * pure destination/currency helpers it builds on. createTrip is NOT a pure assemble* function like
 * the rest of src/data/*.ts (see data-test.ts's own header on why those fetch* functions are
 * untested there) — it has enough new branching (the owner-membership insert, its compensating
 * cleanup on failure, and the optional budget field) to be worth testing directly, with the Supabase
 * client faked out rather than live.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { CURRENCY_OPTIONS, defaultCurrencyForLocale, searchCurrencies } from '@/data/currencies';
import { normalizeDestination, searchDestinations } from '@/data/destinations';
import { currencyExponent } from '@/lib/money';
import { assembleTripsListItems, createTrip, NEW_TRIP_STATUS, validateCreateTripInput, type CreateTripInput } from '@/data/trips';
import type { Database } from '@/types/database';

type TripRow = Database['public']['Tables']['trips']['Row'];

const SAMPLE_TRIP: TripRow = {
  id: 'trip-123',
  owner_id: 'user-1',
  destination_label: null,
  destination: 'Switzerland',
  start_date: '2026-06-10',
  end_date: '2026-06-20',
  status: NEW_TRIP_STATUS,
  currency: 'INR',
  budget_allocated_minor: 0,
  budget_committed_minor: 0,
  hero_image_url: null,
  plan_b_body: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function baseInput(overrides: Partial<CreateTripInput> = {}): CreateTripInput {
  return { destination: 'Switzerland', startDate: '2026-06-10', endDate: '2026-06-20', budgetAmount: '', currency: 'INR', ...overrides };
}

/** A minimal fake of the exact chainable shape createTrip calls, scoped to this test file only. */
function makeMockSupabase(options: {
  memberInsertError?: { message: string } | null;
  deleteError?: { message: string } | null;
}) {
  const tripsInsert = jest.fn();
  const tripsSelect = jest.fn();
  const tripsSingle = jest.fn().mockResolvedValue({ data: SAMPLE_TRIP, error: null });
  const tripsDeleteEq = jest.fn().mockResolvedValue({ error: options.deleteError ?? null });
  const tripsDelete = jest.fn().mockReturnValue({ eq: tripsDeleteEq });
  tripsSelect.mockReturnValue({ single: tripsSingle });
  tripsInsert.mockReturnValue({ select: tripsSelect });

  const memberInsert = jest.fn().mockResolvedValue({ error: options.memberInsertError ?? null });

  const from = jest.fn((table: string) => {
    if (table === 'trips') return { insert: tripsInsert, delete: tripsDelete };
    if (table === 'trip_members') return { insert: memberInsert };
    throw new Error(`unexpected table: ${table}`);
  });

  return {
    client: { from } as unknown as SupabaseClient<Database>,
    tripsInsert,
    tripsDelete,
    tripsDeleteEq,
    memberInsert,
  };
}

describe('searchDestinations', () => {
  it('matches case-insensitively and caps the result count', () => {
    expect(searchDestinations('switz').map((d) => d.name)).toEqual(['Switzerland', 'Zurich', 'Lucerne']);
    expect(searchDestinations('')).toHaveLength(0); // no query shows no results, not the whole list
  });
});

describe('typed destinations and currencies', () => {
  it('tidies what was typed and uses a suggestion’s spelling', () => {
    expect(normalizeDestination('  new   york ')).toBe('New York');
    expect(normalizeDestination(' Fort  Kochi ')).toBe('Fort Kochi');
  });

  it('shows the common currencies first and finds others by code or name', () => {
    expect(searchCurrencies('')).toHaveLength(8);
    expect(searchCurrencies('yen').map((c) => c.key)).toEqual(['JPY']);
    expect(searchCurrencies('lkr').map((c) => c.key)).toEqual(['LKR']);
    expect(searchCurrencies('zzz')).toHaveLength(0);
  });

  it('offers about thirty currencies, each once, each with a fixed number of decimals', () => {
    const keys = CURRENCY_OPTIONS.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(32);
    const intl = jest.spyOn(Intl, 'NumberFormat');
    expect(keys.map(currencyExponent).every((e) => e === 0 || e === 2)).toBe(true);
    expect(intl).not.toHaveBeenCalled();
    intl.mockRestore();
    expect(['JPY', 'KRW', 'VND', 'ISK', 'IDR'].map(currencyExponent)).toEqual([0, 0, 0, 0, 2]);
  });
});

describe('defaultCurrencyForLocale', () => {
  it('maps a known region and falls back to INR for everything else', () => {
    expect(defaultCurrencyForLocale('en-US')).toBe('USD');
    expect(defaultCurrencyForLocale('en-IN')).toBe('INR');
    expect(defaultCurrencyForLocale(null)).toBe('INR');
    expect(defaultCurrencyForLocale('xx-ZZ')).toBe('INR');
  });
});

describe('validateCreateTripInput', () => {
  it('accepts a valid destination, date range, and blank optional budget', () => {
    expect(validateCreateTripInput(baseInput())).toBeNull();
  });

  it('requires a selected destination', () => {
    expect(validateCreateTripInput(baseInput({ destination: '' }))?.destination).toBe('Select a destination.');
  });

  it('accepts any typed destination, up to 80 characters', () => {
    expect(validateCreateTripInput(baseInput({ destination: 'Munnar' }))).toBeNull();
    expect(validateCreateTripInput(baseInput({ destination: '   ' }))?.destination).toBe('Select a destination.');
    expect(validateCreateTripInput(baseInput({ destination: 'x'.repeat(81) }))?.destination).toBe('Use 80 characters or fewer.');
  });

  // Dates are required for new trips (product decision reversed 2026-11-29). The live schema still
  // allows null (an existing trip, Paris, already relies on that — see CreateTripInput's comment),
  // but the Create Trip form itself must not let a new trip through without both dates.
  it('requires a start date', () => {
    expect(validateCreateTripInput(baseInput({ startDate: '' }))?.startDate).toBe('Select a start date.');
  });

  it('requires an end date', () => {
    expect(validateCreateTripInput(baseInput({ endDate: '' }))?.endDate).toBe('Select an end date.');
  });

  it('requires both when both are blank', () => {
    const result = validateCreateTripInput(baseInput({ startDate: '', endDate: '' }));
    expect(result?.startDate).toBe('Select a start date.');
    expect(result?.endDate).toBe('Select an end date.');
  });

  it('accepts both valid dates in order', () => {
    expect(validateCreateTripInput(baseInput({ startDate: '2026-06-10', endDate: '2026-06-20' }))).toBeNull();
  });

  it('rejects an end date earlier than the start date', () => {
    const result = validateCreateTripInput(baseInput({ startDate: '2026-06-20', endDate: '2026-06-10' }));
    expect(result?.endDate).toBe('End date must be on or after the start date.');
  });

  it('rejects a malformed or invalid calendar date', () => {
    expect(validateCreateTripInput(baseInput({ startDate: 'not-a-date' }))?.startDate).toBe('Enter a valid date (YYYY-MM-DD).');
    expect(validateCreateTripInput(baseInput({ startDate: '2026-02-30' }))?.startDate).toBeTruthy();
    expect(validateCreateTripInput(baseInput({ endDate: 'not-a-date' }))?.endDate).toBe('Enter a valid date (YYYY-MM-DD).');
  });

  it('accepts an identical start and end date (a single-day trip)', () => {
    expect(validateCreateTripInput(baseInput({ startDate: '2026-06-10', endDate: '2026-06-10' }))).toBeNull();
  });

  it('accepts a blank budget (optional) and rejects an invalid one', () => {
    expect(validateCreateTripInput(baseInput({ budgetAmount: '' }))).toBeNull();
    expect(validateCreateTripInput(baseInput({ budgetAmount: '250000' }))).toBeNull();
    expect(validateCreateTripInput(baseInput({ budgetAmount: 'not-a-number' }))?.budgetAmount).toBe('Enter a valid amount.');
    expect(validateCreateTripInput(baseInput({ budgetAmount: '-5' }))?.budgetAmount).toBe('Enter a valid amount.');
  });
});

describe('assembleTripsListItems', () => {
  it('maps trip rows to minimal list items with a formatted date range', () => {
    const result = assembleTripsListItems([SAMPLE_TRIP], 'en-IN');
    expect(result).toEqual([{ id: 'trip-123', destination: 'Switzerland', dateRange: 'Jun 10 – Jun 20', past: true }]);
    expect(assembleTripsListItems([SAMPLE_TRIP], 'en-IN', '2000-01-01')[0]).not.toHaveProperty('past');
  });

  it('maps an empty list to an empty list', () => {
    expect(assembleTripsListItems([], 'en-IN')).toEqual([]);
  });

  it('maps a trip with only one date', () => {
    const result = assembleTripsListItems([{ ...SAMPLE_TRIP, start_date: '2026-06-10', end_date: null }], 'en-IN');
    expect(result[0].dateRange).toBe('From Jun 10');
  });

  it('maps a trip with no dates to a placeholder, not a crash', () => {
    const result = assembleTripsListItems([{ ...SAMPLE_TRIP, start_date: null, end_date: null }], 'en-IN');
    expect(result[0].dateRange).toBe('Dates not set');
  });
});

describe('createTrip', () => {
  it('inserts the trip with the owner, defaulted status, and omits budget when left blank (schema default applies)', async () => {
    const { client, tripsInsert, memberInsert, tripsDelete } = makeMockSupabase({});

    const result = await createTrip(client, 'user-1', baseInput());

    expect(tripsInsert).toHaveBeenCalledWith({
      owner_id: 'user-1',
      destination: 'Switzerland',
      start_date: '2026-06-10',
      end_date: '2026-06-20',
      status: NEW_TRIP_STATUS,
      currency: 'INR',
    });
    expect(memberInsert).toHaveBeenCalledWith({ trip_id: 'trip-123', user_id: 'user-1', role: 'owner' });
    expect(tripsDelete).not.toHaveBeenCalled();
    expect(result).toEqual(SAMPLE_TRIP);
  });

  it('converts a provided budget to minor units for the chosen currency', async () => {
    const { client, tripsInsert } = makeMockSupabase({});

    await createTrip(client, 'user-1', baseInput({ budgetAmount: '2500.5', currency: 'INR' }));

    expect(tripsInsert).toHaveBeenCalledWith(expect.objectContaining({ budget_allocated_minor: 250_050, currency: 'INR' }));
  });

  // A blank field must become a real `null`, never an empty string (which the `date` column rejects
  // as malformed, not "no date") — tested directly against createTrip, independent of validation.
  it('converts blank dates to null rather than sending empty strings (both dates blank)', async () => {
    const { client, tripsInsert } = makeMockSupabase({});
    await createTrip(client, 'user-1', baseInput({ startDate: '', endDate: '' }));
    expect(tripsInsert).toHaveBeenCalledWith(expect.objectContaining({ start_date: null, end_date: null }));
  });

  it('converts blank dates to null rather than sending empty strings (one date blank)', async () => {
    const { client, tripsInsert } = makeMockSupabase({});
    await createTrip(client, 'user-1', baseInput({ startDate: '2026-06-10', endDate: '' }));
    expect(tripsInsert).toHaveBeenCalledWith(expect.objectContaining({ start_date: '2026-06-10', end_date: null }));
  });

  it('trims the destination before inserting', async () => {
    const { client, tripsInsert } = makeMockSupabase({});
    await createTrip(client, 'user-1', baseInput({ destination: '  Dubai  ' }));
    expect(tripsInsert).toHaveBeenCalledWith(expect.objectContaining({ destination: 'Dubai' }));
  });

  it('deletes the just-created trip when the membership insert fails (no orphaned trip)', async () => {
    const { client, tripsDelete, tripsDeleteEq } = makeMockSupabase({ memberInsertError: { message: 'permission denied' } });

    await expect(createTrip(client, 'user-1', baseInput())).rejects.toEqual({ message: 'permission denied' });

    expect(tripsDelete).toHaveBeenCalledTimes(1);
    expect(tripsDeleteEq).toHaveBeenCalledWith('id', 'trip-123');
  });

  it('still throws the original membership error even if the compensating delete also fails', async () => {
    const { client } = makeMockSupabase({
      memberInsertError: { message: 'permission denied' },
      deleteError: { message: 'delete also failed' },
    });

    await expect(createTrip(client, 'user-1', baseInput())).rejects.toEqual({ message: 'permission denied' });
  });
});
