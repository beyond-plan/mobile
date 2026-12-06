import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { budgetFixture } from '@/__fixtures__/budget';
import { homeFixture, SAMPLE_NEXT_TRIP_ID } from '@/__fixtures__/home';
import { itineraryFixtures } from '@/__fixtures__/itinerary';
import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { DESTINATIONS } from '@/data/destinations';
import { BudgetScreen } from '@/features/budget/BudgetScreen';
import { ExpenseFormScreen } from '@/features/budget/ExpenseFormScreen';
import { TripBudgetScreen, type TripBudgetScreenProps } from '@/features/budget/TripBudgetScreen';
import { HomeScreen } from '@/features/home/HomeScreen';
import { DESTINATION_PHOTOS, destinationPhoto } from '@/lib/destinationPhotos';
import { ActivityFormScreen, type ActivityFormScreenProps } from '@/features/itinerary/ActivityFormScreen';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('Home (display-only)', () => {
  it('invites a first trip when there are no trips', async () => {
    const onPlanTrip = jest.fn();
    const onJoinTrip = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} nextTrip={null} trips={[]} upcomingTripCount={0} globalBudget={null} onPlanTrip={onPlanTrip} onJoinTrip={onJoinTrip} />);
    expect(screen.getByTestId('home-empty')).toBeTruthy();
    expect(screen.queryByTestId('shortcut-plan')).toBeNull();
    expect(screen.queryByText(/upcoming trip/)).toBeNull();
    await fireEvent.press(screen.getByTestId('home-empty-plan'));
    await fireEvent.press(screen.getByTestId('home-empty-join'));
    expect(onPlanTrip).toHaveBeenCalledTimes(1);
    expect(onJoinTrip).toHaveBeenCalledTimes(1);
  });

  it('does not show the first-trip card when trips exist', async () => {
    await renderScreen(<HomeScreen {...homeFixture} />);
    expect(screen.queryByTestId('home-empty')).toBeNull();
  });

  it('opens Profile from the initials in the top bar', async () => {
    const onOpenProfile = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} onOpenProfile={onOpenProfile} />);
    await fireEvent.press(screen.getByTestId('home-profile'));
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it('renders the reference hierarchy from typed inputs', async () => {
    await renderScreen(<HomeScreen {...homeFixture} onOpenItinerary={() => {}} />);
    expect(screen.getByText('Hi Sambit,')).toBeTruthy();
    expect(screen.getByTestId('next-trip-card')).toBeTruthy();
    // The sample next trip (Switzerland) now has a real destination photo.
    expect(screen.getByTestId('next-trip-photo')).toBeTruthy();
    for (const t of ['Plan a Trip', 'Itinerary', 'Expenses', 'Documents', 'Your Trips', 'Upcoming', 'Planning']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText('₹1,32,500')).toBeTruthy();
    expect(screen.getByText('spent of ₹2,40,000')).toBeTruthy();
    expect(screen.getByText('55%')).toBeTruthy();
    // Both sample trip rows (Switzerland, Dubai) have a mapped destination photo.
    expect(screen.getByTestId('home-trip-thumb-sample-switzerland')).toBeTruthy();
    expect(screen.getByTestId('home-trip-thumb-sample-dubai')).toBeTruthy();
  });

  it('has a real destination photo mapped for every curated destination, not the missing-image fallback', () => {
    for (const destination of DESTINATIONS) {
      expect(DESTINATION_PHOTOS[destination.name]).toBeTruthy();
    }
  });

  it('renders a mapped photo (not the missing-image fallback) for a curated destination beyond the two samples', async () => {
    await renderScreen(
      <HomeScreen
        {...homeFixture}
        nextTrip={{ ...homeFixture.nextTrip!, destination: 'Santorini' }}
        onOpenItinerary={() => {}}
      />,
    );
    expect(screen.getByTestId('next-trip-photo')).toBeTruthy();
    expect(screen.queryByTestId('next-trip-photo-missing')).toBeNull();
  });

  it('wires only the Itinerary shortcut; other controls are presentational', async () => {
    const onOpen = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} onOpenItinerary={onOpen} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('shortcut-itinerary'));
    expect(onOpen).toHaveBeenCalledWith(SAMPLE_NEXT_TRIP_ID);
  });

  it('wires Plan a Trip, the Next Trip arrow, trip rows and View All when callbacks are given', async () => {
    const onPlanTrip = jest.fn();
    const onOpenTrip = jest.fn();
    const onViewAllTrips = jest.fn();
    await renderScreen(
      <HomeScreen {...homeFixture} onOpenItinerary={() => {}} onPlanTrip={onPlanTrip} onOpenTrip={onOpenTrip} onViewAllTrips={onViewAllTrips} />,
    );
    await fireEvent.press(screen.getByTestId('shortcut-plan'));
    expect(onPlanTrip).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('next-trip-open'));
    expect(onOpenTrip).toHaveBeenLastCalledWith(SAMPLE_NEXT_TRIP_ID);
    await fireEvent.press(screen.getByTestId('home-trip-open-sample-dubai'));
    expect(onOpenTrip).toHaveBeenLastCalledWith('sample-dubai');
    await fireEvent.press(screen.getByLabelText('View All'));
    expect(onViewAllTrips).toHaveBeenCalledTimes(1);
  });

  it('opens the Budget tab from the Expenses shortcut, even without a next trip', async () => {
    const onOpenBudget = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} nextTrip={null} onOpenBudget={onOpenBudget} />);
    await fireEvent.press(screen.getByTestId('shortcut-expenses'));
    expect(onOpenBudget).toHaveBeenCalledTimes(1);
  });

  it('shows no notifications control until notifications exist', async () => {
    await renderScreen(<HomeScreen {...homeFixture} />);
    expect(screen.queryByTestId('notifications')).toBeNull();
  });

  it('opens the next trip’s documents from the Documents shortcut', async () => {
    const onOpenDocuments = jest.fn();
    await renderScreen(<HomeScreen {...homeFixture} onOpenDocuments={onOpenDocuments} />);
    await fireEvent.press(screen.getByTestId('shortcut-documents'));
    expect(onOpenDocuments).toHaveBeenCalledWith(SAMPLE_NEXT_TRIP_ID);
  });

  it('has no wired shortcut when there is no next trip', async () => {
    await renderScreen(<HomeScreen {...homeFixture} nextTrip={null} onOpenItinerary={() => {}} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByTestId('next-trip-card')).toBeNull();
  });

  it('shows the general travel photo for any other destination', async () => {
    await renderScreen(
      <HomeScreen
        {...homeFixture}
        nextTrip={{ ...homeFixture.nextTrip!, destination: 'Atlantis' }}
        trips={[{ ...homeFixture.trips[0], id: 'sample-atlantis', destination: 'Atlantis' }]}
        onOpenItinerary={() => {}}
      />,
    );
    expect(screen.getByTestId('next-trip-photo').props.accessibilityLabel).toBe('General travel photo');
    expect(screen.getByTestId('home-trip-thumb-sample-atlantis').props.accessibilityLabel).toBe('General travel photo');
    expect(destinationPhoto('constructor').general).toBe(true);
    expect(destinationPhoto('Paris').general).toBe(false);
  });

  // Dates are optional (2026-11-28); a null duration label must be omitted cleanly, not rendered as
  // a stray "· null"/"· " next to the date range.
  it('omits the duration separator (not "· null") when the next trip has no duration label', async () => {
    await renderScreen(
      <HomeScreen {...homeFixture} nextTrip={{ ...homeFixture.nextTrip!, durationLabel: null }} onOpenItinerary={() => {}} />,
    );
    expect(screen.queryByText(/·/)).toBeNull();
    expect(screen.queryByText(/null/)).toBeNull();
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
    expect(screen.getByTestId('itinerary-empty')).toBeTruthy();
  });

  it('shows the empty state, not a blank screen, for a trip with no itinerary days', async () => {
    await renderScreen(<ItineraryScreen locale="en-IN" days={[]} initialDayKey="" planB={null} onBack={() => {}} />);
    expect(screen.getByText('No activities planned yet.')).toBeTruthy();
    expect(screen.queryByTestId('day-budget-card')).toBeNull();
    expect(screen.queryByTestId('itinerary-add-activity')).toBeNull();
  });

  it('adds for the selected day and opens an activity when wired', async () => {
    const onAddActivity = jest.fn();
    const onOpenActivity = jest.fn();
    const days = [
      { key: 'd1', weekday: 'Wed', date: 'Jun 10', isoDate: '2026-06-10', budget: null, activities: [{ id: 'a1', time: '08:00 am', title: 'Flight', kind: 'flight' as const }] },
      { key: 'd2', weekday: 'Thu', date: 'Jun 11', isoDate: '2026-06-11', budget: null, activities: [] },
    ];
    await renderScreen(
      <ItineraryScreen locale="en-IN" days={days} initialDayKey="d1" planB={null} onBack={() => {}} onAddActivity={onAddActivity} onOpenActivity={onOpenActivity} />,
    );
    await fireEvent.press(screen.getByTestId('timeline-a1'));
    expect(onOpenActivity).toHaveBeenCalledWith('a1');
    await fireEvent.press(screen.getByTestId('day-d2'));
    await fireEvent.press(screen.getByTestId('itinerary-add-activity'));
    expect(onAddActivity).toHaveBeenCalledWith('2026-06-11');
  });
});

describe('ActivityFormScreen', () => {
  function baseProps(overrides: Partial<ActivityFormScreenProps> = {}): ActivityFormScreenProps {
    return {
      mode: 'add',
      destination: 'Switzerland',
      tripDateRange: 'Jun 10 – Jun 20',
      kind: 'flight',
      onKindChange: jest.fn(),
      title: '',
      onTitleChange: jest.fn(),
      subtitle: '',
      onSubtitleChange: jest.fn(),
      date: '2026-06-10',
      onDateChange: jest.fn(),
      time: '',
      onTimeChange: jest.fn(),
      fieldErrors: null,
      errorMessage: null,
      submitting: false,
      onSubmit: jest.fn(),
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('shows the preselected type and lets the user pick another', async () => {
    const onKindChange = jest.fn();
    await renderScreen(<ActivityFormScreen {...baseProps({ onKindChange })} />);
    expect(screen.getByLabelText('Type: Flight')).toBeTruthy();
    expect(screen.queryByTestId('activity-form-kind-option-hotel')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity-form-kind-toggle'));
    await fireEvent.press(screen.getByTestId('activity-form-kind-option-hotel'));
    expect(onKindChange).toHaveBeenCalledWith('hotel');
    expect(screen.queryByTestId('activity-form-kind-option-hotel')).toBeNull();
  });

  it('submits, shows field errors, and has no delete in add mode', async () => {
    const onSubmit = jest.fn();
    await renderScreen(<ActivityFormScreen {...baseProps({ onSubmit, fieldErrors: { title: 'Enter a title.' } })} />);
    expect(screen.getByText('Enter a title.')).toBeTruthy();
    expect(screen.getByText('Trip dates: Jun 10 – Jun 20.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity-form-submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('activity-form-delete')).toBeNull();
  });

  it('asks for a second tap before deleting, and can back out', async () => {
    const onDelete = jest.fn();
    await renderScreen(<ActivityFormScreen {...baseProps({ mode: 'edit', onDelete })} />);
    expect(screen.getByText('Edit activity')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('activity-form-delete'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('activity-form-delete-cancel'));
    expect(screen.queryByTestId('activity-form-delete-confirm')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity-form-delete'));
    await fireEvent.press(screen.getByTestId('activity-form-delete-confirm'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe('Budget (display-only)', () => {
  it('opens a trip’s budget from its row when wired', async () => {
    const onOpenTrip = jest.fn();
    await renderScreen(<BudgetScreen {...budgetFixture} onOpenTrip={onOpenTrip} />);
    const firstTrip = budgetFixture.trips[0];
    await fireEvent.press(screen.getByTestId(`budget-trip-${firstTrip.id}`));
    expect(onOpenTrip).toHaveBeenCalledWith(firstTrip.id);
  });

  it('renders totals with the approved mapping and the trip list', async () => {
    await renderScreen(<BudgetScreen {...budgetFixture} />);
    for (const t of ['₹4,40,000', '₹2,25,000', '₹45,000', '₹1,70,000', '51%', 'Your Trips (3)', '55%', '54%', '25%']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText('Spent')).toBeTruthy();
    expect(screen.getByText('Committed')).toBeTruthy();
    expect(screen.getByText('Remaining')).toBeTruthy();
  });

  it('filters the trip list by status, leaving the totals alone', async () => {
    const trips = [
      { ...budgetFixture.trips[0], status: 'active' as const },
      { ...budgetFixture.trips[1], status: 'upcoming' as const },
      { ...budgetFixture.trips[2], status: 'planning' as const },
    ];
    const onSelectFilter = jest.fn();
    const view = (selectedFilter: 'all' | 'active' | 'completed') => (
      <SafeAreaProvider initialMetrics={metrics}>
        <BudgetScreen {...budgetFixture} trips={trips} selectedFilter={selectedFilter} onSelectFilter={onSelectFilter} />
      </SafeAreaProvider>
    );
    const result = await render(view('all'));
    expect(screen.getByText('Your Trips (3)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('filter-active'));
    expect(onSelectFilter).toHaveBeenCalledWith('active');

    await result.rerender(view('active'));
    expect(screen.getByText('Your Trips (1)')).toBeTruthy();
    expect(screen.getByTestId(`budget-trip-${trips[0].id}`)).toBeTruthy();
    expect(screen.queryByTestId(`budget-trip-${trips[1].id}`)).toBeNull();
    expect(screen.getByText('₹4,40,000')).toBeTruthy();

    await result.rerender(view('completed'));
    expect(screen.getByText('Your Trips (0)')).toBeTruthy();
    expect(screen.getByTestId('budget-filter-empty')).toBeTruthy();
  });

  it('opens the Trips tab from View All', async () => {
    const onViewAllTrips = jest.fn();
    await renderScreen(<BudgetScreen {...budgetFixture} onViewAllTrips={onViewAllTrips} />);
    await fireEvent.press(screen.getByLabelText('View All'));
    expect(onViewAllTrips).toHaveBeenCalledTimes(1);
  });

  it('is display-only without handlers', async () => {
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
    expect(screen.getByRole('header', { name: 'Switzerland' })).toBeTruthy();
    expect(screen.getByTestId('trip-overview-hero-photo')).toBeTruthy();
    expect(screen.getByText('Upcoming')).toBeTruthy();
    expect(screen.getByText('Jun 10 – Jun 20 · 10 Days')).toBeTruthy();
    for (const t of ['Itinerary', 'Budget', 'Checklist', 'Travellers', 'Documents']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    for (const t of [
      'Add Flight',
      'Add Stay',
      'Add Activity',
      'Invite',
      'Trip Essentials',
      '12 activities',
      '4 travellers',
      '6 documents',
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

  it('wires only the back control when no other handlers are given', async () => {
    const onBack = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} onBack={onBack} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('trip-overview-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryAllByRole('tablist')).toHaveLength(0);
  });

  it('wires Add Flight/Stay/Activity and the Itinerary and Budget cards for real trips', async () => {
    const onAddActivity = jest.fn();
    const onOpenItinerary = jest.fn();
    const onOpenBudget = jest.fn();
    await renderScreen(
      <TripOverviewScreen {...fixture} onBack={() => {}} onAddActivity={onAddActivity} onOpenItinerary={onOpenItinerary} onOpenBudget={onOpenBudget} />,
    );
    await fireEvent.press(screen.getByTestId('essential-budget'));
    expect(onOpenBudget).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('quick-action-flight'));
    await fireEvent.press(screen.getByTestId('quick-action-stay'));
    await fireEvent.press(screen.getByTestId('quick-action-activity'));
    expect(onAddActivity.mock.calls).toEqual([['flight'], ['hotel'], ['activity']]);
    await fireEvent.press(screen.getByTestId('essential-itinerary'));
    expect(onOpenItinerary).toHaveBeenCalledTimes(1);
  });

  it('opens the invite screen from Invite Traveller', async () => {
    const onInvite = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} onBack={() => {}} onInvite={onInvite} />);
    await fireEvent.press(screen.getByTestId('quick-action-invite'));
    expect(onInvite).toHaveBeenCalledTimes(1);
  });

  // Controls for unbuilt features are left out (user decision 2026-12-05).
  it('shows nothing marked Coming soon, and no "…" for someone who isn’t the owner', async () => {
    await renderScreen(<TripOverviewScreen {...fixture} onBack={() => {}} onInvite={() => {}} />);
    expect(screen.queryByText('Coming soon')).toBeNull();
    expect(screen.queryByTestId('quick-action-invite-coming-soon')).toBeNull();
    expect(screen.queryByTestId('more-actions')).toBeNull();
    expect(screen.queryByTestId('plan-b-details')).toBeNull();
  });

  it('opens Travellers from its row', async () => {
    const onOpenTravellers = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} onBack={() => {}} onOpenTravellers={onOpenTravellers} />);
    await fireEvent.press(screen.getByTestId('essential-travellers'));
    expect(onOpenTravellers).toHaveBeenCalledTimes(1);
  });

  it('opens documents from the Documents card', async () => {
    const onOpenDocuments = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} onBack={() => {}} onOpenDocuments={onOpenDocuments} />);
    expect(screen.getByText(`${fixture.essentials.documents.itemCount} documents`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('essential-documents'));
    expect(onOpenDocuments).toHaveBeenCalledTimes(1);
  });

  it('opens the checklist from its card, and shows the card with an empty-state line when there are no items', async () => {
    const onOpenChecklist = jest.fn();
    await renderScreen(<TripOverviewScreen {...fixture} checklist={{ completed: 0, total: 0 }} onBack={() => {}} onOpenChecklist={onOpenChecklist} />);
    expect(screen.getByText('Nothing on the checklist yet.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('trip-checklist-card'));
    expect(onOpenChecklist).toHaveBeenCalledTimes(1);
  });

  // Dates are optional (2026-11-28); a null duration label must be omitted cleanly, not rendered as
  // a stray "· null"/"· " next to the date range.
  it('omits the duration separator (not "· null") when the trip has no duration label', async () => {
    await renderScreen(<TripOverviewScreen {...fixture} dateRange="Dates not set" durationLabel={null} onBack={() => {}} />);
    expect(screen.getByText('Dates not set')).toBeTruthy();
    expect(screen.queryByText(/·/)).toBeNull();
    expect(screen.queryByText(/null/)).toBeNull();
  });
});

describe('fixtures', () => {
  it('Budget sample totals reconcile: Available = Allocated − Actual − Committed', () => {
    const t = budgetFixture.totals;
    expect(t.allocatedMinor - t.actualMinor - t.committedMinor).toBe(t.availableMinor);
  });
});

describe('TripBudgetScreen', () => {
  function baseProps(overrides: Partial<TripBudgetScreenProps> = {}): TripBudgetScreenProps {
    return {
      locale: 'en-IN',
      destination: 'Switzerland',
      currency: 'INR',
      allocatedMinor: 5_000_000,
      spentMinor: 1_250_000,
      expenses: [
        { id: 'mine', description: 'Train tickets', dateLabel: 'Jun 10', amountMinor: 1_000_000, canOpen: true },
        { id: 'theirs', description: 'Lunch', dateLabel: 'Jun 11', amountMinor: 250_000, canOpen: false },
      ],
      onBack: jest.fn(),
      onAddExpense: jest.fn(),
      onOpenExpense: jest.fn(),
      ...overrides,
    };
  }

  it('shows spent against the budget and lists expenses', async () => {
    await renderScreen(<TripBudgetScreen {...baseProps()} />);
    expect(screen.getByTestId('trip-budget-spent').props.children).toBe('₹12,500');
    expect(screen.getByText('of ₹50,000 budget · 25% used')).toBeTruthy();
    expect(screen.getByText('Train tickets')).toBeTruthy();
    expect(screen.getByText('₹2,500')).toBeTruthy();
  });

  it('opens only expenses the user added, and adds new ones', async () => {
    const onOpenExpense = jest.fn();
    const onAddExpense = jest.fn();
    await renderScreen(<TripBudgetScreen {...baseProps({ onOpenExpense, onAddExpense })} />);
    await fireEvent.press(screen.getByTestId('trip-budget-expense-mine'));
    await fireEvent.press(screen.getByTestId('trip-budget-expense-theirs'));
    expect(onOpenExpense.mock.calls).toEqual([['mine']]);
    await fireEvent.press(screen.getByTestId('trip-budget-add-expense'));
    expect(onAddExpense).toHaveBeenCalledTimes(1);
  });

  it('says when there is no budget or no expenses yet, and hides Edit budget for non-owners', async () => {
    await renderScreen(<TripBudgetScreen {...baseProps({ allocatedMinor: 0, spentMinor: 0, expenses: [] })} />);
    expect(screen.getByText('No budget set yet.')).toBeTruthy();
    expect(screen.getByText('No expenses yet.')).toBeTruthy();
    expect(screen.queryByTestId('trip-budget-edit')).toBeNull();
  });

  it('edits the budget in place for the owner', async () => {
    const budgetEdit = {
      editing: false,
      draft: '',
      error: null,
      saving: false,
      onStart: jest.fn(),
      onDraftChange: jest.fn(),
      onSave: jest.fn(),
      onCancel: jest.fn(),
    };
    const { rerender } = await renderScreen(<TripBudgetScreen {...baseProps({ budgetEdit })} />);
    await fireEvent.press(screen.getByTestId('trip-budget-edit'));
    expect(budgetEdit.onStart).toHaveBeenCalledTimes(1);

    await rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <TripBudgetScreen {...baseProps({ budgetEdit: { ...budgetEdit, editing: true, draft: '60000', error: 'Enter an amount, e.g. 50000.' } })} />
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Enter an amount, e.g. 50000.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('trip-budget-save'));
    expect(budgetEdit.onSave).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('trip-budget-cancel'));
    expect(budgetEdit.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('ExpenseFormScreen', () => {
  const props = {
    destination: 'Switzerland',
    currency: 'INR',
    amount: '',
    onAmountChange: jest.fn(),
    description: '',
    onDescriptionChange: jest.fn(),
    spentOn: '2026-06-10',
    onSpentOnChange: jest.fn(),
    fieldErrors: null,
    errorMessage: null,
    submitting: false,
    onBack: jest.fn(),
  };

  it('offers to invite friends', async () => {
    const onInviteFriends = jest.fn();
    await renderScreen(<ExpenseFormScreen {...props} mode="add" onSubmit={jest.fn()} onInviteFriends={onInviteFriends} />);
    await fireEvent.press(screen.getByTestId('expense-form-invite'));
    expect(onInviteFriends).toHaveBeenCalledTimes(1);
  });

  it('does not offer to invite friends on someone else expense', async () => {
    await renderScreen(<ExpenseFormScreen {...props} mode="view" onSubmit={jest.fn()} onInviteFriends={jest.fn()} />);
    expect(screen.queryByTestId('expense-form-invite')).toBeNull();
  });

  it('submits, shows errors, labels the amount with the trip currency, and has no delete when adding', async () => {
    const onSubmit = jest.fn();
    await renderScreen(<ExpenseFormScreen {...props} mode="add" onSubmit={onSubmit} fieldErrors={{ amount: 'Enter an amount.' }} />);
    expect(screen.getByText('Amount (INR)')).toBeTruthy();
    expect(screen.getByText('Enter an amount.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('expense-form-submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('expense-form-delete')).toBeNull();
  });

  it('asks for a second tap before deleting', async () => {
    const onDelete = jest.fn();
    await renderScreen(<ExpenseFormScreen {...props} mode="edit" onSubmit={jest.fn()} onDelete={onDelete} />);
    await fireEvent.press(screen.getByTestId('expense-form-delete'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('expense-form-delete-confirm'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
