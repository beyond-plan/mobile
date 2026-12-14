import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { homeFixture, SAMPLE_NEXT_TRIP_ID } from '@/__fixtures__/home';
import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { PhotoSurface } from '@/components/ui';
import { assembleTripsListItems } from '@/data/trips';
import { HomeScreen } from '@/features/home/HomeScreen';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';
import { TripsScreen } from '@/features/trips/TripsScreen';
import { isPastTrip } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

type TripRow = Database['public']['Tables']['trips']['Row'];
const trip = (o: Partial<TripRow> = {}): TripRow => ({
  id: 't1', owner_id: 'u1', destination_label: null, destination: 'Switzerland', start_date: '2027-06-10', end_date: '2027-06-20', status: 'planning', currency: 'INR',
  budget_allocated_minor: 0, budget_committed_minor: 0, hero_image_url: null, plan_b_body: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...o,
});

/** Whether the photo is being turned black and white. */
const isGrey = (testID: string) => {
  const style = screen.getByTestId(testID).props.style;
  const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(Infinity).filter(Boolean)) : style;
  return flat.filter !== undefined;
};

describe('photo colour', () => {
  it('is in colour by default, and black and white when asked', async () => {
    await renderScreen(<PhotoSurface source={1} imageLabel="x" imageTestID="grey" height={100} grayscale />);
    expect(isGrey('grey')).toBe(true);
    await renderScreen(<PhotoSurface source={1} imageLabel="y" imageTestID="colour" height={100} />);
    expect(isGrey('colour')).toBe(false);
  });

  it('counts only finished trips as past', () => {
    const today = '2026-12-11';
    expect(isPastTrip({ status: 'planning', start_date: '2026-06-10', end_date: '2026-06-20' }, today)).toBe(true);
    expect(isPastTrip({ status: 'planning', start_date: '2027-06-10', end_date: '2027-06-20' }, today)).toBe(false);
    expect(isPastTrip({ status: 'planning', start_date: '2026-12-10', end_date: '2026-12-12' }, today)).toBe(false); // under way
    expect(isPastTrip({ status: 'planning', start_date: '2026-12-01', end_date: '2026-12-11' }, today)).toBe(false); // ends today
    expect(isPastTrip({ status: 'planning', start_date: '2026-12-01', end_date: '2026-12-10' }, today)).toBe(true);
    expect(isPastTrip({ status: 'completed', start_date: null, end_date: null }, today)).toBe(true); // no dates: the stored status stands
    expect(isPastTrip({ status: 'planning', start_date: null, end_date: null }, today)).toBe(false);
  });

  it('marks only past trips in the Trips list data', () => {
    const items = assembleTripsListItems([trip({ id: 'old', end_date: '2026-06-20', start_date: '2026-06-10' }), trip({ id: 'next' })], 'en-IN', '2026-12-11');
    expect(items.map((i) => [i.id, i.past ?? false])).toEqual([['old', true], ['next', false]]);
  });

  it('shows upcoming trips in colour and past trips in black and white on the Trips screen', async () => {
    const items = assembleTripsListItems([trip({ id: 'old', start_date: '2026-06-10', end_date: '2026-06-20' }), trip({ id: 'next' })], 'en-IN', '2026-12-11');
    await renderScreen(<TripsScreen trips={items} errorMessage={null} onRetry={jest.fn()} onOpenTrip={jest.fn()} onCreateTrip={jest.fn()} />);
    const photos = screen.getAllByLabelText(/Switzerland/).filter((n) => n.props.source !== undefined);
    expect(photos).toHaveLength(2);
    const greyFlags = photos.map((n) => {
      const style = n.props.style;
      const flat = Array.isArray(style) ? Object.assign({}, ...style.flat(Infinity).filter(Boolean)) : style;
      return flat.filter !== undefined;
    });
    expect(greyFlags).toEqual([true, false]);
  });

  it('shows Home\'s next trip in colour, and past trips on Home in black and white', async () => {
    const past = { id: 'p', destination: 'Dubai', dateRange: 'Jun 1 – Jun 5', status: { label: 'Completed', tone: 'muted' as const }, past: true };
    await renderScreen(<HomeScreen {...homeFixture} trips={[past, { ...homeFixture.trips[0], id: 'u' }]} />);
    expect(isGrey('next-trip-photo')).toBe(false);
    expect(isGrey('home-trip-thumb-p')).toBe(true);
    expect(isGrey('home-trip-thumb-u')).toBe(false);
  });

  it('colours the Trip Overview hero unless the trip is over', async () => {
    const fixture = tripOverviewFixtures[SAMPLE_NEXT_TRIP_ID];
    await renderScreen(<TripOverviewScreen {...fixture} heroImageSource={1} onBack={jest.fn()} />);
    expect(isGrey('trip-overview-hero-photo')).toBe(false);
  });

  it('keeps the Trip Overview hero black and white once the trip is over', async () => {
    const fixture = tripOverviewFixtures[SAMPLE_NEXT_TRIP_ID];
    await renderScreen(<TripOverviewScreen {...fixture} heroImageSource={1} past onBack={jest.fn()} />);
    expect(isGrey('trip-overview-hero-photo')).toBe(true);
  });
});
