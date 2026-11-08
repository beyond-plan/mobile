import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { budgetFixture } from '@/__fixtures__/budget';
import { homeFixture, SAMPLE_NEXT_TRIP_ID } from '@/__fixtures__/home';
import { itineraryFixtures } from '@/__fixtures__/itinerary';
import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { BudgetScreen } from '@/features/budget/BudgetScreen';
import { HomeScreen } from '@/features/home/HomeScreen';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('Home (display-only)', () => {
  it('renders the reference hierarchy from typed inputs', async () => {
    await renderScreen(<HomeScreen {...homeFixture} onOpenItinerary={() => {}} />);
    expect(screen.getByText('Hi Sambit,')).toBeTruthy();
    expect(screen.getByTestId('next-trip-card')).toBeTruthy();
    // Missing destination photo is a decorative, screen-reader-hidden area.
    expect(screen.getByTestId('next-trip-photo-missing', { includeHiddenElements: true })).toBeTruthy();
    for (const t of ['Plan a Trip', 'Itinerary', 'Expenses', 'Documents', 'Your Trips', 'Upcoming', 'Planning']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText(/₹1,32,500 \/ ₹2,40,000/)).toBeTruthy();
    expect(screen.getByText('55%')).toBeTruthy();
  });

  it('wires only the Itinerary shortcut; other controls are presentational', async () => {
    const onOpen = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} onOpenItinerary={onOpen} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('shortcut-itinerary'));
    expect(onOpen).toHaveBeenCalledWith(SAMPLE_NEXT_TRIP_ID);
  });

  it('has no wired shortcut when there is no next trip', async () => {
    await renderScreen(<HomeScreen {...homeFixture} nextTrip={null} onOpenItinerary={() => {}} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByTestId('next-trip-card')).toBeNull();
  });
});

describe('Itinerary (display-only)', () => {
  const fixture = itineraryFixtures[SAMPLE_NEXT_TRIP_ID];

  it('renders the selected day budget, activities and Plan B', async () => {
    await renderScreen(<ItineraryScreen {...fixture} onBack={() => {}} />);
    expect(screen.getByText('₹12,000')).toBeTruthy();
    expect(screen.getByText('₹4,500')).toBeTruthy();
    expect(screen.getByText('62%')).toBeTruthy();
    for (const a of ['Breakfast at the hotel', 'Visit Jungfraujoch', 'Top of Europe', 'Back to hotel & relax']) {
      expect(screen.getByText(a)).toBeTruthy();
    }
    expect(screen.getByTestId('plan-b-banner')).toBeTruthy();
  });

  it('wires back and day selection only', async () => {
    const onBack = jest.fn();
    await renderScreen(<ItineraryScreen {...fixture} onBack={onBack} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('itinerary-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });

  it('shows no invented content for days without sample data', async () => {
    await renderScreen(<ItineraryScreen {...fixture} onBack={() => {}} />);
    await fireEvent.press(screen.getByTestId('day-jun-11'));
    expect(screen.queryByTestId('day-budget-card')).toBeNull();
    expect(screen.queryByText('Breakfast at the hotel')).toBeNull();
    expect(screen.getByTestId('plan-b-banner')).toBeTruthy();
  });
});

describe('Budget (display-only)', () => {
  it('renders totals with the approved mapping and the trip list', async () => {
    await renderScreen(<BudgetScreen {...budgetFixture} />);
    for (const t of ['₹4,40,000', '₹2,25,000', '₹45,000', '₹1,70,000', '51%', 'Your Trips (3)', '55%', '54%', '25%']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getAllByText('Spent')).toHaveLength(2); // ring caption + Spent metric
    expect(screen.getByText('Committed')).toBeTruthy();
    expect(screen.getByText('Remaining')).toBeTruthy();
  });

  it('has no wired controls: the status filter is presentational until F7', async () => {
    await renderScreen(<BudgetScreen {...budgetFixture} />);
    // Nothing is exposed as interactive: no buttons, and the filter has no tab/tablist roles.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
    // The reference selection is shown, and pressing an option changes nothing.
    const selectedClass = () => String(screen.getByTestId('filter-all').props.className);
    expect(selectedClass()).toContain('bg-ivory-primary');
    await fireEvent.press(screen.getByTestId('filter-completed'));
    expect(selectedClass()).toContain('bg-ivory-primary');
    expect(String(screen.getByTestId('filter-completed').props.className)).not.toContain('bg-ivory-primary');
    // The full sample list is shown; no status filtering exists.
    expect(screen.getByText('Your Trips (3)')).toBeTruthy();
  });
});

describe('Trip Overview (display-only)', () => {
  const fixture = tripOverviewFixtures[SAMPLE_NEXT_TRIP_ID];

  it('renders the reference hierarchy from typed inputs', async () => {
    await renderScreen(<TripOverviewScreen {...fixture} onBack={() => {}} />);
    expect(screen.getByText('Trip Overview')).toBeTruthy();
    expect(screen.getByText('Everything for your Switzerland trip')).toBeTruthy();
    expect(screen.getByTestId('trip-overview-hero-photo')).toBeTruthy();
    expect(screen.getByText('Upcoming')).toBeTruthy();
    expect(screen.getByText('Jun 10 – Jun 20 · 10 Days')).toBeTruthy();
    expect(screen.getByText('Overview')).toBeTruthy();
    // "Itinerary", "Budget", "Travellers" and "Documents" each appear twice: once in the in-trip
    // selector and once as a Trip Essentials row title.
    for (const t of ['Itinerary', 'Budget', 'Travellers', 'Documents']) {
      expect(screen.getAllByText(t)).toHaveLength(2);
    }
    for (const t of [
      'Add Flight',
      'Add Stay',
      'Add Activity',
      'Invite Traveller',
      'Trip Essentials',
      '12 Activities',
      '4 Members',
      '6 Items',
    ]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText(/₹1,32,500 \/ ₹2,40,000/)).toBeTruthy();
    expect(screen.getByText('6 of 8 completed')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('12°C')).toBeTruthy();
    expect(screen.getByText('Interlaken, CH')).toBeTruthy();
    expect(screen.getByTestId('plan-b-banner')).toBeTruthy();
  });

  it('wires only the back control; the in-trip selector stays presentational', async () => {
    const onBack = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} onBack={onBack} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('trip-overview-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
  });
});

describe('fixtures', () => {
  it('Budget sample totals reconcile: Available = Allocated − Actual − Committed', () => {
    const t = budgetFixture.totals;
    expect(t.allocatedMinor - t.actualMinor - t.committedMinor).toBe(t.availableMinor);
  });
});
