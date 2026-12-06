/**
 * Focused test for `fetchTripOverviewData`'s new single-request shape (src/data/tripOverview.ts,
 * changed 2026-11-29 to replace 5 separate round trips with one embedded-resource request — see that
 * file's own doc comment for the measurements behind the change). Unlike most `fetch*` functions in
 * this codebase (left untested — see data-test.ts's header), this one has new, non-trivial mapping
 * logic (summing itinerary_activities across every itinerary_day, reading counts from embedded array
 * lengths) that's worth covering directly, the same way src/data/trips.ts's createTrip is.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { fetchTripOverviewData, type TripOverviewSourceData } from '@/data/tripOverview';
import type { Database } from '@/types/database';

function makeMockSupabase(embeddedTrip: Record<string, unknown>) {
  const single = jest.fn().mockResolvedValue({ data: embeddedTrip, error: null });
  const eq = jest.fn().mockReturnValue({ single });
  const select = jest.fn().mockReturnValue({ eq });
  const from = jest.fn().mockReturnValue({ select });
  return { client: { from } as unknown as SupabaseClient<Database>, from, select, eq, single };
}

const BASE_TRIP = {
  id: 'trip-1',
  owner_id: 'user-1',
  destination: 'Paris',
  start_date: null,
  end_date: null,
  status: 'planning',
  currency: 'INR',
  budget_allocated_minor: 0,
  budget_committed_minor: 0,
  hero_image_url: null,
  plan_b_body: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('fetchTripOverviewData', () => {
  it('issues exactly one request for the trip and all its embedded resources', async () => {
    const { client, from, select, eq } = makeMockSupabase({
      ...BASE_TRIP,
      documents: [],
      trip_members: [{ user_id: 'user-1' }],
      checklist_items: [],
      itinerary_days: [],
    });

    await fetchTripOverviewData(client, 'trip-1', null);

    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith('trips');
    expect(select).toHaveBeenCalledWith(
      '*, documents(id), trip_albums(id), trip_members(user_id), checklist_items(*), itinerary_days(itinerary_activities(id)), expenses(amount_minor)',
    );
    expect(eq).toHaveBeenCalledWith('id', 'trip-1');
  });

  it('sums the trip’s expenses into its spent amount', async () => {
    const { client } = makeMockSupabase({
      ...BASE_TRIP,
      documents: [],
      trip_members: [],
      checklist_items: [],
      itinerary_days: [],
      expenses: [{ amount_minor: 150_000 }, { amount_minor: 25_050 }],
    });

    const result = await fetchTripOverviewData(client, 'trip-1', null);

    expect(result.spentMinor).toBe(175_050);
  });

  it('counts documents and travellers from the embedded array lengths', async () => {
    const { client } = makeMockSupabase({
      ...BASE_TRIP,
      documents: [{ id: 'd1' }, { id: 'd2' }],
      trip_albums: [{ id: 'a1' }],
      trip_members: [{ user_id: 'user-1' }, { user_id: 'user-2' }, { user_id: 'user-3' }],
      checklist_items: [],
      itinerary_days: [],
    });

    const result = await fetchTripOverviewData(client, 'trip-1', null);

    expect(result.documentCount).toBe(2);
    expect(result.albumCount).toBe(1);
    expect(result.travellerCount).toBe(3);
  });

  it('sums itinerary_activities across every itinerary_day, not just the first', async () => {
    const { client } = makeMockSupabase({
      ...BASE_TRIP,
      documents: [],
      trip_members: [],
      checklist_items: [],
      itinerary_days: [
        { itinerary_activities: [{ id: 'a1' }, { id: 'a2' }] },
        { itinerary_activities: [{ id: 'a3' }] },
        { itinerary_activities: [] },
      ],
    });

    const result = await fetchTripOverviewData(client, 'trip-1', null);

    expect(result.itineraryActivityCount).toBe(3);
  });

  it('handles a trip with no embedded rows at all (e.g. Paris: no itinerary, no checklist yet)', async () => {
    const { client } = makeMockSupabase({
      ...BASE_TRIP,
      documents: null,
      trip_members: null,
      checklist_items: null,
      itinerary_days: null,
      expenses: null,
    });

    const result = await fetchTripOverviewData(client, 'trip-1', null);

    const expected: TripOverviewSourceData = {
      trip: expect.objectContaining({ id: 'trip-1' }) as unknown as TripOverviewSourceData['trip'],
      spentMinor: 0,
      itineraryActivityCount: 0,
      travellerCount: 0,
      documentCount: 0,
      albumCount: 0,
      checklistItems: [],
      weather: null,
    };
    expect(result).toEqual(expected);
  });

  it('passes the checklist rows through unchanged', async () => {
    const checklistItems = [{ id: 'c1', trip_id: 'trip-1', label: 'Pack bags', is_completed: true, position: 0 }];
    const { client } = makeMockSupabase({ ...BASE_TRIP, documents: [], trip_members: [], checklist_items: checklistItems, itinerary_days: [] });

    const result = await fetchTripOverviewData(client, 'trip-1', null);

    expect(result.checklistItems).toEqual(checklistItems);
  });

  it('propagates a query error rather than swallowing it', async () => {
    const single = jest.fn().mockResolvedValue({ data: null, error: { message: 'not found' } });
    const eq = jest.fn().mockReturnValue({ single });
    const select = jest.fn().mockReturnValue({ eq });
    const from = jest.fn().mockReturnValue({ select });
    const client = { from } as unknown as SupabaseClient<Database>;

    await expect(fetchTripOverviewData(client, 'missing-trip', null)).rejects.toEqual({ message: 'not found' });
  });
});
