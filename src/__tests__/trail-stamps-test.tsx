import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { COUNTRY_CODES, NOT_COUNTED_AS_COUNTRIES } from '@/data/countryCodes';
import { COUNTRIES } from '@/data/emergencyCard';
import { buildTrailStamps, COUNTRIES_IN_THE_WORLD, fetchTrailStamps, flagFor, monthYear, type StampStop, type StampTrip } from '@/data/trailStamps';
import { TrailStampsScreen } from '@/features/profile/TrailStampsScreen';
import { AddVisitedPlaceScreen } from '@/features/profile/AddVisitedPlaceScreen';
import { fetchProfileStats } from '@/data/profileStats';
import { addVisitedPlace, fetchVisitedPlaces, removeVisitedPlace, validateVisitedPlace, type VisitedPlace } from '@/data/visitedPlaces';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const trip = (id: string, destination: string, start: string | null, end: string | null, label: string | null = null): StampTrip => ({
  id, destination, destination_label: label, start_date: start, end_date: end, status: 'planning',
});
const stop = (trip_id: string, city: string, country: string | null = null): StampStop => ({ trip_id, city, country, nights: null });
const TODAY = '2027-06-01';

describe('flags and the country list', () => {
  it('makes a flag emoji from a country name, and none for a place without one', () => {
    expect(flagFor('Vietnam')).toBe('🇻🇳');
    expect(flagFor('India')).toBe('🇮🇳');
    expect(flagFor('Abkhazia')).toBeNull();
    expect(flagFor(null)).toBeNull();
  });

  it('covers every country in the list and counts the 195 only once (North Korea is not in the list)', () => {
    const unknown = COUNTRIES.filter((c) => !(c in COUNTRY_CODES) && !['Abkhazia', 'Akrotiri and Dhekelia', 'Northern Cyprus', 'South Ossetia', 'Transnistria'].includes(c));
    expect(unknown).toEqual([]);
    expect([...NOT_COUNTED_AS_COUNTRIES].filter((c) => !COUNTRIES.includes(c))).toEqual([]);
    expect(COUNTRIES.length - NOT_COUNTED_AS_COUNTRIES.size).toBe(COUNTRIES_IN_THE_WORLD - 1);
    expect(new Set(Object.values(COUNTRY_CODES)).size).toBe(Object.keys(COUNTRY_CODES).length);
  });

  it('writes months and years', () => {
    expect(monthYear('2027-03-14')).toBe('Mar 2027');
    expect(monthYear(null)).toBeNull();
  });
});

describe('building Trail Stamps', () => {
  const trips = [
    trip('old', 'Goa', '2025-01-01', '2025-01-05'),
    trip('viet', 'Hanoi', '2026-06-01', '2026-06-15', 'Vietnam'),
    trip('next', 'Tokyo', '2027-09-01', '2027-09-09'),
    trip('now', 'Paris', '2027-05-30', '2027-06-10'),
  ];
  const stops = [stop('viet', 'Hanoi'), stop('viet', 'Hoi An'), stop('viet', 'Da Nang')];

  it('counts only trips whose end date has passed, most recent first, merging cities of one country', () => {
    const result = buildTrailStamps([...trips, trip('goa2', 'Jaipur', '2026-12-01', '2026-12-03')], stops, TODAY);
    expect(result.stamps.map((s) => s.country)).toEqual(['India', 'Vietnam']);
    const india = result.stamps[0];
    expect(india.cities).toEqual(['Jaipur', 'Goa']);
    expect(india.year).toBe(2026);
    expect(india.tripIds).toEqual(['goa2', 'old']);
    const vietnam = result.stamps[1];
    expect(vietnam.cities).toEqual(['Hanoi', 'Hoi An', 'Da Nang']);
    expect(vietnam.flag).toBe('🇻🇳');
    expect(result.countries).toBe(2);
    expect(result.cities).toBe(5);
  });

  it('lists trips not yet over as Up next, earliest first, and never as stamps', () => {
    const result = buildTrailStamps(trips, stops, TODAY);
    expect(result.stamps.map((s) => s.country)).not.toContain('Japan');
    expect(result.stamps.map((s) => s.country)).not.toContain('France');
    expect(result.upNext).toEqual([
      { tripId: 'now', title: 'Paris', flag: '🇫🇷', when: 'May 2027' },
      { tripId: 'next', title: 'Tokyo', flag: '🇯🇵', when: 'Sep 2027' },
    ]);
  });

  it('counts a city once and a stop in another country as its own stamp', () => {
    const result = buildTrailStamps(
      [trip('eu', 'Paris', '2026-05-01', '2026-05-09', 'France + 1 more country'), trip('eu2', 'paris', '2026-08-01', '2026-08-03')],
      [stop('eu', 'Paris'), stop('eu', 'Rome', 'Italy')],
      TODAY,
    );
    expect(result.stamps.map((s) => s.country).sort()).toEqual(['France', 'Italy']);
    expect(result.cities).toBe(2);
    expect(result.stamps.find((s) => s.country === 'France')!.tripIds).toEqual(['eu2', 'eu']);
  });

  it('skips a place with no known country, and a trip with no end date is never finished', () => {
    const result = buildTrailStamps([trip('x', 'Nowhereville', '2025-01-01', '2025-01-02'), trip('y', 'Goa', null, null)], [], TODAY);
    expect(result.stamps).toEqual([]);
    expect(result.upNext.map((u) => u.tripId)).toEqual(['y']);
    expect(result.percentOfWorld).toBeNull();
  });

  it('works out the percent of the world, rounded down, and ignores territories', () => {
    const ten = ['Goa', 'Hanoi', 'Paris', 'Rome', 'Tokyo', 'Bangkok', 'London', 'Berlin', 'Madrid', 'Lisbon'];
    const many = ten.map((d, i) => trip(`t${i}`, d, '2025-01-01', '2025-01-02'));
    const result = buildTrailStamps(many, [], TODAY);
    expect(result.countries).toBe(result.stamps.length);
    expect(result.percentOfWorld).toBe(Math.floor((result.countries / 195) * 100));
    const territory = buildTrailStamps([trip('p', 'Hong Kong', '2025-01-01', '2025-01-02')], [stop('p', 'Hong Kong', 'Hong Kong')], TODAY);
    expect(territory.countries).toBe(1);
    expect(territory.percentOfWorld).toBeNull();
  });

  it('reads trips and stops, and still works when stops cannot be read', async () => {
    const tripRows = [{ ...trip('viet', 'Hanoi', '2026-06-01', '2026-06-15', 'Vietnam') }];
    const ok = fakeSupabase({ 'trips.select': [{ data: tripRows }], 'trip_stops.select': [{ data: [stop('viet', 'Hanoi'), stop('viet', 'Hoi An')] }] });
    expect((await fetchTrailStamps(ok.client, TODAY)).stamps[0].cities).toEqual(['Hanoi', 'Hoi An']);
    const noStops = fakeSupabase({ 'trips.select': [{ data: tripRows }], 'trip_stops.select': [{ error: { message: 'x' } }] });
    expect((await fetchTrailStamps(noStops.client, TODAY)).stamps[0].cities).toEqual(['Hanoi']);
    await expect(fetchTrailStamps(fakeSupabase({ 'trips.select': [{ error: { message: 'x' } }] }).client, TODAY)).rejects.toBeTruthy();
  });
});

describe('Trail Stamps screen', () => {
  const data = buildTrailStamps(
    [trip('viet', 'Hanoi', '2026-06-01', '2026-06-15', 'Vietnam'), trip('goa', 'Goa', '2025-01-01', '2025-01-05'), trip('next', 'Tokyo', '2027-09-01', '2027-09-09')],
    [stop('viet', 'Hanoi'), stop('viet', 'Hoi An')],
    TODAY,
  );
  const base = { errorMessage: null, onRetry: jest.fn(), onBack: jest.fn() };

  it('shows the totals, a card per country and Up next, and opens trips', async () => {
    const opened: string[] = [];
    await renderScreen(<TrailStampsScreen {...base} data={data} onOpenCountry={(ids) => opened.push(ids.join('+'))} onOpenTrip={(id) => opened.push(`trip:${id}`)} />);
    expect(screen.getByText('2 countries · 3 cities · 1% of the world')).toBeTruthy();
    expect(screen.getByLabelText('Vietnam, 2026, Hanoi, Hoi An, 1 trip')).toBeTruthy();
    expect(screen.getByTestId('trail-stamp-cities-Vietnam')).toHaveTextContent('Hanoi · Hoi An');
    expect(screen.getByText('Up next')).toBeTruthy();
    expect(screen.getByLabelText('Tokyo, Sep 2027')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('trail-stamp-Vietnam'));
    await fireEvent.press(screen.getByTestId('trail-up-next-next'));
    expect(opened).toEqual(['viet', 'trip:next']);
  });

  it('shows a loading state', async () => {
    await renderScreen(<TrailStampsScreen {...base} data={null} />);
    expect(screen.getByTestId('trail-stamps-loading')).toBeTruthy();
  });

  it('shows an error with a retry button', async () => {
    const retry = jest.fn();
    await renderScreen(<TrailStampsScreen {...base} data={null} errorMessage="Couldn't load your Trail Stamps." onRetry={retry} />);
    await fireEvent.press(screen.getByTestId('trail-stamps-retry'));
    expect(retry).toHaveBeenCalled();
  });

  it('shows an empty page before any trip is over', async () => {
    await renderScreen(<TrailStampsScreen {...base} data={buildTrailStamps([], [], TODAY)} />);
    expect(screen.getByTestId('trail-stamps-empty')).toBeTruthy();
    expect(screen.queryByText('Up next')).toBeNull();
  });
});

describe('places I have been', () => {
  const place = (id: string, country: string, city: string | null, year: number | null): VisitedPlace => ({ id, country, city, year });

  it('checks what was typed: a country from the list, an optional city, an optional year not in the future', () => {
    expect(validateVisitedPlace({ country: 'Japan', city: '  Kyoto ', year: '2019' }, 2026).value).toEqual({ country: 'Japan', city: 'Kyoto', year: 2019 });
    expect(validateVisitedPlace({ country: 'Japan', city: '', year: '' }, 2026).value).toEqual({ country: 'Japan', city: null, year: null });
    expect(validateVisitedPlace({ country: 'Atlantis', city: '', year: '' }, 2026).errors.country).toBeTruthy();
    expect(validateVisitedPlace({ country: '', city: '', year: '' }, 2026).value).toBeNull();
    expect(validateVisitedPlace({ country: 'Japan', city: '', year: '2027' }, 2026).errors.year).toBeTruthy();
    expect(validateVisitedPlace({ country: 'Japan', city: '', year: '1899' }, 2026).errors.year).toBeTruthy();
    expect(validateVisitedPlace({ country: 'Japan', city: '', year: '20x9' }, 2026).errors.year).toBeTruthy();
    expect(validateVisitedPlace({ country: 'Japan', city: 'x'.repeat(81), year: '' }, 2026).errors.city).toBeTruthy();
  });

  it('adds, lists and removes the places', async () => {
    const { client, calls } = fakeSupabase({ 'visited_places.select': [{ data: [{ id: 'p1', country: 'Japan', city: 'Kyoto', year: 2019 }] }] });
    expect(await fetchVisitedPlaces(client)).toEqual([place('p1', 'Japan', 'Kyoto', 2019)]);
    await addVisitedPlace(client, { country: 'Peru', city: null, year: 2015 });
    await removeVisitedPlace(client, 'p1');
    expect(calls[1]).toMatchObject({ table: 'visited_places', op: 'insert', values: { country: 'Peru', city: null, year: 2015 } });
    expect(calls[2]).toMatchObject({ table: 'visited_places', op: 'delete', filters: [['eq', 'id', 'p1']] });
    await expect(addVisitedPlace(fakeSupabase({ 'visited_places.insert': [{ error: { message: 'x' } }] }).client, { country: 'Peru', city: null, year: null })).rejects.toBeTruthy();
  });

  it('merges them with trips: same country once, a stamp of their own otherwise, newest year first', () => {
    const trips = [trip('viet', 'Hanoi', '2026-06-01', '2026-06-15', 'Vietnam')];
    const result = buildTrailStamps(trips, [stop('viet', 'Hanoi')], TODAY, [place('a', 'Vietnam', 'Sapa', 2012), place('b', 'Japan', 'Kyoto', 2019), place('c', 'Peru', null, null), place('d', 'Japan', 'Osaka', 2021)]);
    expect(result.stamps.map((s) => s.country)).toEqual(['Vietnam', 'Japan', 'Peru']);
    const vietnam = result.stamps[0];
    expect(vietnam.cities).toEqual(['Hanoi', 'Sapa']);
    expect(vietnam.year).toBe(2026);
    expect(vietnam.addedByYou).toBe(false);
    const japan = result.stamps[1];
    expect(japan).toMatchObject({ cities: ['Kyoto', 'Osaka'], year: 2021, addedByYou: true, tripIds: [] });
    expect(result.countries).toBe(3);
    expect(result.cities).toBe(4);
    expect(result.added).toHaveLength(4);
  });

  it('counts them in the Profile numbers and still works when they cannot be read', async () => {
    const trips = [{ id: 'g', destination: 'Goa', destination_label: null, start_date: '2026-01-01', end_date: '2026-01-02', status: 'completed' }];
    const ok = fakeSupabase({ 'trips.select': [{ data: trips }], 'visited_places.select': [{ data: [{ id: 'p', country: 'Japan', city: 'Kyoto', year: 2019 }] }] });
    expect(await fetchProfileStats(ok.client, TODAY)).toMatchObject({ countries: 2, cities: 2 });
    const broken = fakeSupabase({ 'trips.select': [{ data: trips }], 'visited_places.select': [{ error: { message: 'x' } }] });
    expect(await fetchProfileStats(broken.client, TODAY)).toMatchObject({ countries: 1, cities: 1 });
  });

  const base = { errorMessage: null, onRetry: jest.fn(), onBack: jest.fn() };
  const withAdded = buildTrailStamps([], [], TODAY, [place('p1', 'Japan', 'Kyoto', 2019)]);

  it('shows an added place with its label, a list to remove from, and the add button', async () => {
    const removed: string[] = [];
    const onAddPlace = jest.fn();
    await renderScreen(<TrailStampsScreen {...base} data={withAdded} onAddPlace={onAddPlace} onRemovePlace={(id) => removed.push(id)} />);
    expect(screen.getByText('Added by you · 2019')).toBeTruthy();
    expect(screen.getByLabelText('Japan, 2019, Kyoto, added by you')).toBeTruthy();
    expect(screen.getByText('Places you added')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('trail-stamps-remove-p1'));
    await fireEvent.press(screen.getByTestId('trail-stamps-add'));
    expect(removed).toEqual(['p1']);
    expect(onAddPlace).toHaveBeenCalled();
  });

  it('lets a person add a first place from an empty page', async () => {
    const onAddPlace = jest.fn();
    await renderScreen(<TrailStampsScreen {...base} data={buildTrailStamps([], [], TODAY)} onAddPlace={onAddPlace} />);
    await fireEvent.press(screen.getByTestId('trail-stamps-add'));
    expect(onAddPlace).toHaveBeenCalled();
  });

  it('adds a place: search a country, pick it, then save', async () => {
    const Form = () => {
      const [country, setCountry] = useState('');
      return (
        <AddVisitedPlaceScreen country={country} onCountryChange={setCountry} city="" onCityChange={jest.fn()} year="" onYearChange={jest.fn()} errors={{}} saving={false} errorMessage={null} onSave={onSave} onBack={jest.fn()} />
      );
    };
    const onSave = jest.fn();
    await renderScreen(<Form />);
    await fireEvent.changeText(screen.getByTestId('add-visited-place-country-search'), 'jap');
    await fireEvent.press(screen.getByTestId('add-visited-place-country-option-Japan'));
    expect(screen.getByTestId('add-visited-place-country')).toHaveTextContent('Japan');
    await fireEvent.press(screen.getByTestId('add-visited-place-save'));
    expect(onSave).toHaveBeenCalled();
  });
});
