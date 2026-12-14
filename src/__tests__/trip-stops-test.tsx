import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DESTINATIONS } from '@/data/destinations';
import { COUNTRIES } from '@/data/emergencyCard';
import { assembleHomeProps } from '@/data/home';
import { createTrip, assembleTripsListItems } from '@/data/trips';
import { fetchTripEditData, updateTrip } from '@/data/tripEditing';
import { assembleItineraryProps } from '@/data/itinerary';
import { buildStops, saveTripStops, stopForDay, stopsOrDestination, tripLabel, type TripStop } from '@/data/tripStops';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';
import { StopsField } from '@/features/trips/StopsField';
import { fakeSupabase } from '@/test-support/fakeSupabase';
import type { Database } from '@/types/database';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

type TripRow = Database['public']['Tables']['trips']['Row'];
const TRIP: TripRow = {
  id: 'trip-1', owner_id: 'u1', destination: 'Hanoi', destination_label: 'Vietnam', start_date: '2027-06-10', end_date: '2027-06-20', status: 'planning', currency: 'INR',
  budget_allocated_minor: 0, budget_committed_minor: 0, hero_image_url: null, plan_b_body: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};

describe('the destination list and countries', () => {
  it('names every country the suggestion list uses in the country list', () => {
    const unknown = [...new Set(DESTINATIONS.map((d) => d.country))].filter((c) => !COUNTRIES.includes(c));
    expect(unknown).toEqual([]);
  });
});

describe('tripLabel', () => {
  const stop = (city: string, country: string | null = null): TripStop => ({ city, country });

  it('has no name for one stop: the card shows the destination', () => {
    expect(tripLabel([stop('Hanoi')])).toBeNull();
  });

  it('uses the country when the cities share it', () => {
    expect(tripLabel([stop('Hanoi'), stop('Da Nang'), stop('Hoi An', 'Vietnam')])).toBe('Vietnam');
  });

  it('says how many more countries when the stops span countries', () => {
    expect(tripLabel([stop('Paris'), stop('Rome')])).toBe('France + 1 more country');
    expect(tripLabel([stop('Paris'), stop('Rome'), stop('Tokyo')])).toBe('France + 2 more countries');
  });

  it('falls back to the first city when no country is known', () => {
    expect(tripLabel([stop('Foo'), stop('Bar')])).toBe('Foo + 1 more');
  });
});

describe('buildStops and stopsOrDestination', () => {
  it('puts the destination first with its listed country, then the extra cities', () => {
    expect(buildStops('hanoi', null, [{ city: 'Da Nang', country: 'Vietnam' }])).toEqual([
      { city: 'Hanoi', country: 'Vietnam', nights: null },
      { city: 'Da Nang', country: 'Vietnam', nights: null },
    ]);
  });

  it('uses the chosen country for a place the list does not know, and gives an unknown extra city the trip country', () => {
    expect(buildStops('Sapa Valley', 'Vietnam', [{ city: 'Mystery Bay', country: null }])).toEqual([
      { city: 'Sapa Valley', country: 'Vietnam', nights: null },
      { city: 'Mystery Bay', country: 'Vietnam', nights: null },
    ]);
  });

  it('keeps a stop in another country as it is', () => {
    expect(buildStops('Hanoi', null, [{ city: 'Bangkok', country: null }]).map((s) => s.country)).toEqual(['Vietnam', 'Thailand']);
  });

  it('treats a trip with no stored stops as one stop, its destination', () => {
    expect(stopsOrDestination('Hanoi', [])).toEqual([{ city: 'Hanoi', country: 'Vietnam' }]);
    expect(stopsOrDestination('Hanoi', [{ city: 'Hanoi', country: 'Vietnam' }, { city: 'Hoi An', country: 'Vietnam' }])).toHaveLength(2);
  });

  it('never makes more than twenty stops', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ city: `City ${i}`, country: null }));
    expect(buildStops('Hanoi', null, many)).toHaveLength(20);
  });
});

describe('saving stops', () => {
  it('sends the stops and the card name to the database function', async () => {
    const { client, calls } = fakeSupabase({});
    await saveTripStops(client, 't1', [{ city: 'Hanoi', country: 'Vietnam' }, { city: 'Hoi An', country: 'Vietnam' }]);
    expect(calls[0]).toMatchObject({
      table: 'rpc',
      op: 'set_trip_stops',
      values: { p_trip_id: 't1', p_stops: [{ city: 'Hanoi', country: 'Vietnam' }, { city: 'Hoi An', country: 'Vietnam' }], p_label: 'Vietnam' },
    });
  });

  it('raises when the database refuses (not the Trail Captain)', async () => {
    const { client } = fakeSupabase({ 'rpc.set_trip_stops': [{ error: { code: '42501', message: 'Only the Trail Captain can change the stops.' } }] });
    await expect(saveTripStops(client, 't1', [{ city: 'Hanoi', country: null }])).rejects.toMatchObject({ code: '42501' });
  });
});

describe('createTrip with stops', () => {
  const input = { destination: 'Hanoi', startDate: '2027-06-10', endDate: '2027-06-20', budgetAmount: '', currency: 'INR' };
  const queue = () => ({ 'trips.insert': [{ data: { ...TRIP, destination_label: null } }] });

  it('saves nothing extra for a single listed city', async () => {
    const { client, calls } = fakeSupabase(queue());
    await createTrip(client, 'u1', input);
    expect(calls.some((c) => c.op === 'set_trip_stops')).toBe(false);
  });

  it('saves the stops and returns the trip with its card name when there are several cities', async () => {
    const { client, calls } = fakeSupabase(queue());
    const trip = await createTrip(client, 'u1', { ...input, extraStops: [{ city: 'Hoi An', country: null }] });
    expect(calls.find((c) => c.op === 'set_trip_stops')?.values).toMatchObject({ p_label: 'Vietnam' });
    expect(trip.destination_label).toBe('Vietnam');
  });

  it('saves the chosen country for a place the list does not know', async () => {
    const { client, calls } = fakeSupabase(queue());
    await createTrip(client, 'u1', { ...input, destination: 'Sapa Valley', country: 'Vietnam' });
    expect(calls.find((c) => c.op === 'set_trip_stops')?.values).toMatchObject({ p_stops: [{ city: 'Sapa Valley', country: 'Vietnam' }] });
  });

  it('deletes the new trip if its stops could not be saved', async () => {
    const { client, calls } = fakeSupabase({ ...queue(), 'rpc.set_trip_stops': [{ error: { message: 'nope' } }] });
    await expect(createTrip(client, 'u1', { ...input, extraStops: [{ city: 'Hoi An', country: null }] })).rejects.toBeTruthy();
    expect(calls.some((c) => c.table === 'trips' && c.op === 'delete')).toBe(true);
  });
});

describe('editing a trip with stops', () => {
  it('loads the extra cities after the destination, and the country only when the list does not know the place', async () => {
    const row = (destination: string, stops: { city: string; country: string | null; position: number }[]) => ({
      data: {
        id: 't1', owner_id: 'u1', destination, start_date: '2027-06-10', end_date: '2027-06-20', currency: 'INR', budget_allocated_minor: 0, plan_b_body: null,
        trip_members: [], expenses: [], repayments: [], trip_stops: stops,
      },
    });
    const listed = await fetchTripEditData(
      fakeSupabase({ 'trips.select': [row('Hanoi', [{ city: 'Hoi An', country: 'Vietnam', position: 1 }, { city: 'Hanoi', country: 'Vietnam', position: 0 }])] }).client,
      't1',
    );
    expect(listed.input.extraStops).toEqual([{ city: 'Hoi An', country: 'Vietnam', nights: null }]);
    expect(listed.input.country).toBeNull();

    const typed = await fetchTripEditData(fakeSupabase({ 'trips.select': [row('Sapa Valley', [{ city: 'Sapa Valley', country: 'Vietnam', position: 0 }])] }).client, 't1');
    expect(typed.input.country).toBe('Vietnam');
    expect(typed.input.extraStops).toEqual([]);
  });

  it('saves the stops with the trip, and leaves them alone when the form sends none', async () => {
    const base = { destination: 'Hanoi', startDate: '2027-06-10', endDate: '2027-06-20', budgetAmount: '', currency: 'INR' };
    const queues = () => ({
      'trips.select': [{ data: { currency: 'INR', expenses: [], repayments: [], itinerary_days: [] } }],
      'trips.update': [{ data: [{ id: 't1' }] }],
    });
    const withStops = fakeSupabase(queues());
    await updateTrip(withStops.client, 't1', { ...base, extraStops: [{ city: 'Hoi An', country: null }] }, 'en-IN');
    expect(withStops.calls.find((c) => c.op === 'set_trip_stops')?.values).toMatchObject({ p_label: 'Vietnam' });

    const without = fakeSupabase(queues());
    await updateTrip(without.client, 't1', base, 'en-IN');
    expect(without.calls.some((c) => c.op === 'set_trip_stops')).toBe(false);
  });
});

describe('the name on cards', () => {
  it('uses the card name on the Trips list and Home, while the photo still follows the destination', () => {
    const [item] = assembleTripsListItems([TRIP], 'en-IN', '2026-01-01');
    expect(item.destination).toBe('Hanoi');
    expect(item.title).toBe('Vietnam');
    const [plain] = assembleTripsListItems([{ ...TRIP, destination_label: null }], 'en-IN', '2026-01-01');
    expect(plain.title).toBeUndefined();
    const profile = { id: 'u1', display_name: 'Sam', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' };
    const home = assembleHomeProps({ profile, trips: [TRIP], expenses: [] }, 'en-IN', '2026-01-01');
    expect(home.nextTrip?.title).toBe('Vietnam');
    expect(home.nextTrip?.destination).toBe('Hanoi');
  });
});

function Harness({ destination, initialExtra = [] as TripStop[], initialCountry = null as string | null }: { destination: string; initialExtra?: TripStop[]; initialCountry?: string | null }) {
  const [extra, setExtra] = useState<TripStop[]>(initialExtra);
  const [country, setCountry] = useState<string | null>(initialCountry);
  const [firstNights, setFirstNights] = useState<number | null>(null);
  return <StopsField destination={destination} country={country} onCountryChange={setCountry} extraStops={extra} onExtraStopsChange={setExtra} firstNights={firstNights} onFirstNightsChange={setFirstNights} />;
}

describe('StopsField', () => {
  it('adds another city from the suggestions and removes it again', async () => {
    await renderScreen(<Harness destination="Hanoi" />);
    expect(screen.queryByTestId('stops-country-search')).toBeNull(); // the list knows Hanoi
    await fireEvent.press(screen.getByTestId('stops-add'));
    await fireEvent.changeText(screen.getByTestId('stops-city-search'), 'da nan');
    await fireEvent.press(screen.getByTestId('stops-city-option-da-nang'));
    expect(screen.getByTestId('stops-remove-0')).toHaveTextContent(/Da Nang/);
    await fireEvent.press(screen.getByTestId('stops-remove-0'));
    expect(screen.queryByTestId('stops-remove-0')).toBeNull();
  });

  it('lets a typed city in, but not the destination again', async () => {
    await renderScreen(<Harness destination="Hanoi" />);
    await fireEvent.press(screen.getByTestId('stops-add'));
    await fireEvent.changeText(screen.getByTestId('stops-city-search'), 'Hanoi');
    expect(screen.queryByTestId('stops-city-use-typed')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('stops-city-search'), 'Mystery Bay');
    await fireEvent.press(screen.getByTestId('stops-city-use-typed'));
    expect(screen.getByTestId('stops-remove-0')).toHaveTextContent(/Mystery Bay/);
  });

  it('asks which country for a place the list does not know, and shows the choice', async () => {
    await renderScreen(<Harness destination="Sapa Valley" />);
    await fireEvent.changeText(screen.getByTestId('stops-country-search'), 'vietn');
    await fireEvent.press(screen.getByTestId('stops-country-option-Vietnam'));
    expect(screen.getByTestId('stops-country')).toHaveTextContent(/Vietnam/);
    await fireEvent.press(screen.getByTestId('stops-country-change'));
    await waitFor(() => expect(screen.getByTestId('stops-country-search')).toBeTruthy());
  });
});

describe('stopForDay', () => {
  const stops: TripStop[] = [
    { city: 'Hanoi', country: 'Vietnam', nights: 3 },
    { city: 'Hoi An', country: 'Vietnam', nights: 2 },
    { city: 'Da Nang', country: 'Vietnam' },
  ];

  it('puts each day in the city it is spent in: N nights cover N days, the last stop covers the rest', () => {
    const day = (date: string) => stopForDay(stops, '2027-06-10', date);
    expect(day('2027-06-10')).toEqual({ city: 'Hanoi', dayNumber: 1 });
    expect(day('2027-06-12')).toEqual({ city: 'Hanoi', dayNumber: 3 });
    expect(day('2027-06-13')).toEqual({ city: 'Hoi An', dayNumber: 4 });
    expect(day('2027-06-14')).toEqual({ city: 'Hoi An', dayNumber: 5 });
    expect(day('2027-06-15')).toEqual({ city: 'Da Nang', dayNumber: 6 });
    expect(day('2027-06-30')).toEqual({ city: 'Da Nang', dayNumber: 21 });
  });

  it('gives no label for one stop, no start date, a day before the trip, or a missing night count', () => {
    expect(stopForDay([stops[0]], '2027-06-10', '2027-06-10')).toBeNull();
    expect(stopForDay(stops, null, '2027-06-10')).toBeNull();
    expect(stopForDay(stops, '2027-06-10', '2027-06-09')).toBeNull();
    expect(stopForDay([{ city: 'A', country: null }, { city: 'B', country: null }], '2027-06-10', '2027-06-10')).toBeNull();
  });
});

describe('nights on stops', () => {
  it('keeps nights on the first city and the extra ones when building and saving stops', async () => {
    const built = buildStops('Hanoi', null, [{ city: 'Hoi An', country: null, nights: 2 }, { city: 'Da Nang', country: null }], 3);
    expect(built.map((s) => s.nights)).toEqual([3, 2, null]);
    const { client, calls } = fakeSupabase({});
    await saveTripStops(client, 't1', built);
    expect((calls[0].values as { p_stops: { nights: number | null }[] }).p_stops.map((s) => s.nights)).toEqual([3, 2, null]);
  });

  it('loads the nights back for editing', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 't1', owner_id: 'u1', destination: 'Hanoi', start_date: '2027-06-10', end_date: '2027-06-20', currency: 'INR', budget_allocated_minor: 0, plan_b_body: null, trip_members: [], expenses: [], repayments: [], trip_stops: [{ city: 'Hanoi', country: 'Vietnam', nights: 3, position: 0 }, { city: 'Hoi An', country: 'Vietnam', nights: null, position: 1 }] } }],
    });
    const loaded = await fetchTripEditData(client, 't1');
    expect(loaded.input.firstNights).toBe(3);
    expect(loaded.input.extraStops).toEqual([{ city: 'Hoi An', country: 'Vietnam', nights: null }]);
  });
});

describe('the Itinerary day label', () => {
  const day = { id: 'd1', trip_id: 't1', date: '2027-06-13', day_budget_minor: null };
  const stops: TripStop[] = [{ city: 'Hanoi', country: 'Vietnam', nights: 3 }, { city: 'Hoi An', country: 'Vietnam' }];

  it('shows the day number and city for a trip with nights set, and nothing otherwise', () => {
    const withLabel = assembleItineraryProps({ trip: TRIP, days: [day], activities: [], expenses: [], stops }, 'en-IN');
    expect(withLabel.days[0].dayLabel).toBe('Day 4 · Hoi An');
    const plain = assembleItineraryProps({ trip: TRIP, days: [day], activities: [], expenses: [] }, 'en-IN');
    expect(plain.days[0].dayLabel).toBeUndefined();
  });

  it('shows the label on the screen', async () => {
    const props = assembleItineraryProps({ trip: TRIP, days: [day], activities: [], expenses: [], stops }, 'en-IN');
    await renderScreen(<ItineraryScreen {...props} onBack={() => {}} />);
    expect(screen.getByTestId('itinerary-day-label')).toHaveTextContent('Day 4 · Hoi An');
  });
});

describe('StopsField nights', () => {
  it('shows nights only once there is a second city, and steps them up and down', async () => {
    await renderScreen(<Harness destination="Hanoi" />);
    expect(screen.queryByTestId('stops-nights')).toBeNull();
    await fireEvent.press(screen.getByTestId('stops-add'));
    await fireEvent.changeText(screen.getByTestId('stops-city-search'), 'da nan');
    await fireEvent.press(screen.getByTestId('stops-city-option-da-nang'));
    expect(screen.getByTestId('stops-nights-0-value')).toHaveTextContent('Not set');
    expect(screen.queryByTestId('stops-nights-1')).toBeNull(); // the last city is the rest of the trip
    await fireEvent.press(screen.getByTestId('stops-nights-0-plus'));
    await fireEvent.press(screen.getByTestId('stops-nights-0-plus'));
    expect(screen.getByTestId('stops-nights-0-value')).toHaveTextContent('2 nights');
    await fireEvent.press(screen.getByTestId('stops-nights-0-minus'));
    await fireEvent.press(screen.getByTestId('stops-nights-0-minus'));
    expect(screen.getByTestId('stops-nights-0-value')).toHaveTextContent('Not set');
  });
});
