/**
 * Unit tests for the F7 data layer's PURE parts only (date/status formatting, and the assemble*
 * functions that map already-fetched Supabase rows to each screen's existing prop types). These run
 * without a live Supabase project. The fetch* functions that actually call Supabase are untested here
 * — see supabase/README.md.
 *
 * Row objects below are deliberately NOT imported from src/__fixtures__: that directory is sample UI
 * data for display-only screens, and is kept clearly separate from this (simulated) live-data layer.
 */
import { assembleBudgetProps } from '@/data/budget';
import { assembleHomeProps } from '@/data/home';
import { assembleItineraryProps } from '@/data/itinerary';
import { assembleTripOverviewProps } from '@/data/tripOverview';
import { DESTINATION_PHOTOS } from '@/lib/destinationPhotos';
import { formatDateRange, formatDurationLabel, formatShortDate, formatTimeOfDay, formatWeekday } from '@/lib/dateFormat';
import { statusDisplay } from '@/lib/statusDisplay';
import { effectiveTripStatus, hasTripEnded, localIsoDate } from '@/lib/tripStatus';
import type { Database } from '@/types/database';

const LOCALE = 'en-IN';
// Fixed "today", before every sample trip below, so stored statuses apply unless a test moves it.
const TODAY = '2026-05-01';

// Independently verifies formatWeekday (a different method than Intl's own weekday formatting),
// rather than hardcoding a specific real-calendar weekday for a sample date by hand.
const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function expectedWeekday(iso: string): string {
  return WEEKDAY_ABBR[new Date(`${iso}T00:00:00Z`).getUTCDay()];
}

type TripRow = Database['public']['Tables']['trips']['Row'];

function makeTrip(overrides: Partial<TripRow>): TripRow {
  return {
    id: 'trip-1',
    owner_id: 'user-1',
    destination_label: null,
    destination: 'Switzerland',
    start_date: '2026-06-10',
    end_date: '2026-06-20',
    status: 'upcoming',
    currency: 'INR',
    budget_allocated_minor: 24_000_000,
    budget_committed_minor: 0,
    hero_image_url: null,
    plan_b_body: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('dateFormat', () => {
  it('formats a date range matching the approved reference style', () => {
    expect(formatDateRange('2026-06-10', '2026-06-20', LOCALE)).toBe('Jun 10 – Jun 20');
  });

  it('formats duration as an exclusive day count ("10 Days", not 11)', () => {
    expect(formatDurationLabel('2026-06-10', '2026-06-20')).toBe('10 Days');
  });

  it('formats a single day as singular', () => {
    expect(formatDurationLabel('2026-06-10', '2026-06-11')).toBe('1 Day');
  });

  it('formats weekday and short date', () => {
    expect(formatWeekday('2026-06-10', LOCALE)).toBe(expectedWeekday('2026-06-10'));
    expect(formatShortDate('2026-06-10', LOCALE)).toBe('Jun 10');
  });

  it('formats a Postgres time value as a 12-hour clock string', () => {
    expect(formatTimeOfDay('08:00:00', LOCALE)).toMatch(/08:00\s*am/i);
  });

  // Dates are optional (2026-11-28, pending supabase/migrations/20261128000100_trips_optional_dates.sql).
  it('formats a date range with only a start date', () => {
    expect(formatDateRange('2026-06-10', null, LOCALE)).toBe('From Jun 10');
  });

  it('formats a date range with only an end date', () => {
    expect(formatDateRange(null, '2026-06-20', LOCALE)).toBe('Until Jun 20');
  });

  it('formats a date range with neither date', () => {
    expect(formatDateRange(null, null, LOCALE)).toBe('Dates not set');
  });

  it('returns no duration label (not a guessed value) when either date is missing', () => {
    expect(formatDurationLabel(null, '2026-06-20')).toBeNull();
    expect(formatDurationLabel('2026-06-10', null)).toBeNull();
    expect(formatDurationLabel(null, null)).toBeNull();
  });
});

describe('statusDisplay', () => {
  it('maps the two evidenced statuses', () => {
    expect(statusDisplay('upcoming')).toEqual({ label: 'Upcoming', tone: 'emphasis' });
    expect(statusDisplay('planning')).toEqual({ label: 'Planning', tone: 'muted' });
  });

  it('defaults the two unconfirmed statuses to muted rather than guessing emphasis', () => {
    expect(statusDisplay('active').tone).toBe('muted');
    expect(statusDisplay('completed').tone).toBe('muted');
  });
});

describe('assembleHomeProps', () => {
  it('derives next trip, trip list and global budget from trip rows', () => {
    const trips = [
      makeTrip({ id: 'sw', destination: 'Switzerland', status: 'upcoming' }),
      makeTrip({
        id: 'db',
        destination: 'Dubai',
        status: 'planning',
        start_date: '2026-08-14',
        end_date: '2026-08-18',
        budget_allocated_minor: 8_000_000,
      }),
    ];
    // Spent is the sum of each trip's expenses: Switzerland 1,32,500 (two expenses), Dubai 20,000.
    const expenses = [
      { trip_id: 'sw', amount_minor: 10_000_000 },
      { trip_id: 'sw', amount_minor: 3_250_000 },
      { trip_id: 'db', amount_minor: 2_000_000 },
    ];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses }, LOCALE, TODAY);

    expect(result.greetingName).toBe('Sambit');
    expect(result.nextTrip).toEqual({ id: 'sw', destination: 'Switzerland', dateRange: 'Jun 10 – Jun 20', durationLabel: '10 Days', countdownLabel: 'In 40 days' });
    // Every trip that hasn't ended counts, whatever its status (decision 2026-12-03): Dubai is 'planning'.
    expect(result.upcomingTripCount).toBe(2);
    expect(result.trips).toHaveLength(2);
    expect(result.trips[0].status).toEqual({ label: 'Upcoming', tone: 'emphasis' });
    expect(result.trips[1].status).toEqual({ label: 'Planning', tone: 'muted' });
    // Both trips share INR, so the global budget sums both.
    expect(result.globalBudget).toEqual({ actualMinor: 15_250_000, allocatedMinor: 32_000_000, currency: 'INR' });
  });

  it('excludes trips in a different currency from the global budget total', () => {
    const trips = [makeTrip({ id: 'sw', currency: 'INR' }), makeTrip({ id: 'us', currency: 'USD', budget_allocated_minor: 500_000 })];
    const expenses = [
      { trip_id: 'sw', amount_minor: 13_250_000 },
      { trip_id: 'us', amount_minor: 100_000 },
    ];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses }, LOCALE, TODAY);
    expect(result.globalBudget).toEqual({ actualMinor: 13_250_000, allocatedMinor: 24_000_000, currency: 'INR', otherCurrencyTrips: 1 });
  });

  it('has no next trip when every trip is completed', () => {
    const trips = [makeTrip({ status: 'completed' })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip).toBeNull();
  });

  it('makes a newly created Planning trip the next trip', () => {
    const trips = [makeTrip({ id: 'new', status: 'planning' })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip?.id).toBe('new');
    expect(result.upcomingTripCount).toBe(1);
    expect(result.trips[0].status).toEqual({ label: 'Planning', tone: 'muted' });
  });

  it('skips a trip that has ended and shows it as Completed', () => {
    const trips = [
      makeTrip({ id: 'past', status: 'planning', start_date: '2026-03-01', end_date: '2026-03-05' }),
      makeTrip({ id: 'future', status: 'planning' }),
    ];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip?.id).toBe('future');
    expect(result.upcomingTripCount).toBe(1);
    expect(result.trips.find((t) => t.id === 'past')?.status).toEqual({ label: 'Completed', tone: 'muted' });
  });

  it('keeps an ongoing trip as the next trip and shows it as Active', () => {
    const trips = [makeTrip({ id: 'now', status: 'planning', start_date: '2026-04-28', end_date: '2026-05-03' })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip?.id).toBe('now');
    expect(result.nextTrip?.countdownLabel).toBe('Happening now');
    expect(result.trips[0].status).toEqual({ label: 'Active', tone: 'muted' });
  });

  it('lists trips earliest first', () => {
    const trips = [makeTrip({ id: 'later', start_date: '2026-09-01', end_date: '2026-09-05' }), makeTrip({ id: 'sooner' })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.trips.map((t) => t.id)).toEqual(['sooner', 'later']);
  });

  // Dates are optional (2026-11-28); a dateless trip must never crash the pure mapping layer.
  it('a dated trip is picked as next over an equally-eligible dateless one', () => {
    const trips = [
      makeTrip({ id: 'no-dates', destination: 'Dubai', status: 'upcoming', start_date: null, end_date: null }),
      makeTrip({ id: 'dated', destination: 'Switzerland', status: 'upcoming', start_date: '2026-06-10', end_date: '2026-06-20' }),
    ];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip?.id).toBe('dated');
  });

  it('a dateless next trip has a placeholder date range and no duration label', () => {
    const trips = [makeTrip({ id: 'no-dates', status: 'upcoming', start_date: null, end_date: null })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip).toEqual({ id: 'no-dates', destination: 'Switzerland', dateRange: 'Dates not set', durationLabel: null });
    expect(result.trips[0].dateRange).toBe('Dates not set');
  });

  it('a next trip with only a start date shows it without a duration label', () => {
    const trips = [makeTrip({ id: 'one-date', status: 'upcoming', start_date: '2026-06-10', end_date: null })];
    const result = assembleHomeProps({ profile: { id: 'user-1', display_name: 'Sambit', locale: null, avatar_path: null, emergency_contact_name: null, emergency_contact_phone: null, upi_id: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false, health_notice_accepted_at: null, passport_country: null, passport_expires_on: null, created_at: '', updated_at: '' }, trips, expenses: [] }, LOCALE, TODAY);
    expect(result.nextTrip).toEqual({ id: 'one-date', destination: 'Switzerland', dateRange: 'From Jun 10', durationLabel: null, countdownLabel: 'In 40 days' });
  });
});

describe('assembleBudgetProps', () => {
  it('reconciles totals and counts filters by status', () => {
    const trips = [
      makeTrip({ id: 'a', status: 'active', budget_allocated_minor: 10_000_00, budget_committed_minor: 1_000_00 }),
      makeTrip({ id: 'b', status: 'upcoming', budget_allocated_minor: 20_000_00, budget_committed_minor: 0 }),
      makeTrip({ id: 'c', status: 'completed', budget_allocated_minor: 5_000_00, budget_committed_minor: 0 }),
    ];
    const expenses = [
      { trip_id: 'a', amount_minor: 3_000_00 },
      { trip_id: 'a', amount_minor: 2_000_00 },
      { trip_id: 'b', amount_minor: 2_000_00 },
      { trip_id: 'c', amount_minor: 5_000_00 },
    ];
    const result = assembleBudgetProps({ trips, expenses, insight: null }, LOCALE, TODAY);

    expect(result.totals.allocatedMinor).toBe(35_000_00);
    expect(result.totals.actualMinor).toBe(12_000_00);
    expect(result.trips.map((t) => t.actualMinor)).toEqual([5_000_00, 2_000_00, 5_000_00]);
    expect(result.totals.committedMinor).toBe(1_000_00);
    expect(result.totals.availableMinor).toBe(result.totals.allocatedMinor - result.totals.actualMinor - result.totals.committedMinor);

    expect(result.filters).toEqual([
      { key: 'all', label: 'All Trips' },
      { key: 'active', label: 'Active (1)' },
      { key: 'upcoming', label: 'Upcoming (1)' },
      { key: 'completed', label: 'Completed (1)' },
    ]);
    // The filter stays presentational (no interaction wiring in this milestone).
    expect(result.selectedFilter).toBe('all');
  });

  it('a "planning" trip that has not started is listed under Upcoming as well as All Trips', () => {
    const trips = [makeTrip({ status: 'planning' })];
    const result = assembleBudgetProps({ trips, expenses: [], insight: null }, LOCALE, TODAY);
    expect(result.filters.find((f) => f.key === 'all')?.label).toBe('All Trips');
    expect(result.filters.find((f) => f.key === 'active')?.label).toBe('Active (0)');
    expect(result.filters.find((f) => f.key === 'upcoming')?.label).toBe('Upcoming (1)');
    expect(result.trips[0].status).toBe('upcoming');
    expect(result.filters.find((f) => f.key === 'completed')?.label).toBe('Completed (0)');
  });

  it('a dateless trip gets a placeholder date range rather than crashing', () => {
    const trips = [makeTrip({ id: 'no-dates', start_date: null, end_date: null })];
    const result = assembleBudgetProps({ trips, expenses: [], insight: null }, LOCALE, TODAY);
    expect(result.trips[0].dateRange).toBe('Dates not set');
  });

  it('counts planning trips as Active or Completed once their dates say so', () => {
    const trips = [
      makeTrip({ id: 'now', status: 'planning', start_date: '2026-04-28', end_date: '2026-05-03' }),
      makeTrip({ id: 'past', status: 'planning', start_date: '2026-03-01', end_date: '2026-03-05' }),
    ];
    const result = assembleBudgetProps({ trips, expenses: [], insight: null }, LOCALE, TODAY);
    expect(result.filters.find((f) => f.key === 'active')?.label).toBe('Active (1)');
    expect(result.filters.find((f) => f.key === 'completed')?.label).toBe('Completed (1)');
  });
});

describe('tripStatus', () => {
  it('lets dates decide Active and Completed, and keeps the stored status otherwise', () => {
    const trip = { status: 'planning', start_date: '2026-06-10', end_date: '2026-06-20' };
    expect(effectiveTripStatus(trip, '2026-06-09')).toBe('planning');
    expect(effectiveTripStatus(trip, '2026-06-10')).toBe('active');
    expect(effectiveTripStatus(trip, '2026-06-20')).toBe('active');
    expect(effectiveTripStatus(trip, '2026-06-21')).toBe('completed');
    expect(effectiveTripStatus({ ...trip, status: 'upcoming' }, '2026-06-01')).toBe('upcoming');
  });

  it('keeps the stored status for a trip without both dates', () => {
    expect(effectiveTripStatus({ status: 'planning', start_date: null, end_date: null }, '2026-06-21')).toBe('planning');
    expect(hasTripEnded({ status: 'planning', start_date: null, end_date: null }, '2099-01-01')).toBe(false);
  });

  it('formats today as a local YYYY-MM-DD date', () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('assembleItineraryProps', () => {
  it('derives weekday/date, day budget and activities from rows', () => {
    const trip = makeTrip({});
    const days = [{ id: 'day-1', trip_id: 'trip-1', date: '2026-06-10', day_budget_minor: 1_200_000 }];
    const activities = [
      { id: 'act-1', day_id: 'day-1', time: '08:00:00', title: 'Breakfast at the hotel', subtitle: null, kind: 'breakfast' as const, position: 0, audience: 'everyone' },
      { id: 'act-2', day_id: 'day-1', time: '10:00:00', title: 'Visit Jungfraujoch', subtitle: 'Top of Europe', kind: 'mountain' as const, position: 1, audience: 'everyone' },
    ];
    // That day's spent is the sum of expenses dated that day (7,500); the next day's doesn't count.
    const expenses = [
      { spent_on: '2026-06-10', amount_minor: 500_000 },
      { spent_on: '2026-06-10', amount_minor: 250_000 },
      { spent_on: '2026-06-11', amount_minor: 999_000 },
    ];
    const result = assembleItineraryProps({ trip, days, activities, expenses }, LOCALE);

    expect(result.days).toHaveLength(1);
    const [day] = result.days;
    expect(day.weekday).toBe(expectedWeekday('2026-06-10'));
    expect(day.date).toBe('Jun 10');
    expect(day.budget).toEqual({ dayBudgetMinor: 1_200_000, remainingMinor: 450_000, spentPercent: 62, currency: 'INR' });
    expect(day.activities.map((a) => a.title)).toEqual(['Breakfast at the hotel', 'Visit Jungfraujoch']);
    expect(day.activities[1].subtitle).toBe('Top of Europe');
    expect(result.initialDayKey).toBe('day-1');
    expect(result.planB).toBeNull();
  });

  it('orders a day by time, and exposes each day’s ISO date for "Add activity"', () => {
    const trip = makeTrip({});
    const days = [{ id: 'day-1', trip_id: 'trip-1', date: '2026-06-10', day_budget_minor: null }];
    const activities = [
      { id: 'late', day_id: 'day-1', time: '18:00:00', title: 'Dinner', subtitle: null, kind: 'food' as const, position: 0, audience: 'everyone' },
      { id: 'early', day_id: 'day-1', time: '07:30:00', title: 'Flight', subtitle: null, kind: 'flight' as const, position: 0, audience: 'everyone' },
    ];
    const result = assembleItineraryProps({ trip, days, activities, expenses: [] }, LOCALE);
    expect(result.days[0].activities.map((a) => a.id)).toEqual(['early', 'late']);
    expect(result.days[0].activities[0].kind).toBe('flight');
    expect(result.days[0].isoDate).toBe('2026-06-10');
  });

  it('shows no budget card for a day without a day budget, even when money was spent that day', () => {
    const trip = makeTrip({});
    const days = [{ id: 'day-2', trip_id: 'trip-1', date: '2026-06-11', day_budget_minor: null }];
    const result = assembleItineraryProps({ trip, days, activities: [], expenses: [{ spent_on: '2026-06-11', amount_minor: 1_000 }] }, LOCALE);
    expect(result.days[0].budget).toBeNull();
    expect(result.days[0].activities).toHaveLength(0);
  });

  it('surfaces plan_b_body as the Plan B banner', () => {
    const trip = makeTrip({ plan_b_body: 'In case of bad weather: Visit Glacier Palace.' });
    const result = assembleItineraryProps({ trip, days: [], activities: [], expenses: [] }, LOCALE);
    expect(result.planB).toEqual({ title: 'Plan B', body: 'In case of bad weather: Visit Glacier Palace.' });
  });
});

describe('assembleTripOverviewProps', () => {
  it('derives essentials, checklist percentage and hero image from rows', () => {
    const trip = makeTrip({ plan_b_body: 'Visit Glacier Palace or explore Interlaken town.' });
    const checklistItems = [
      { id: 'c1', trip_id: 'trip-1', label: 'Book flights', is_completed: true, position: 0 },
      { id: 'c2', trip_id: 'trip-1', label: 'Pack bags', is_completed: true, position: 1 },
      { id: 'c3', trip_id: 'trip-1', label: 'Travel insurance', is_completed: false, position: 2 },
    ];
    const result = assembleTripOverviewProps(
      {
        trip,
        spentMinor: 13_250_000,
        itineraryActivityCount: 12,
        travellerCount: 4,
        documentCount: 6,
        checklistItems,
        weather: { tempC: 12, location: 'Interlaken, CH' },
      },
      LOCALE,
      TODAY,
    );

    expect(result.destination).toBe('Switzerland');
    // No hero_image_url set: the destination's own photo.
    expect(result.heroImageSource).toBe(DESTINATION_PHOTOS.Switzerland);
    expect(result.heroImageLabel).toBe('Switzerland destination photo');
    expect(result.status).toEqual({ label: 'Upcoming', tone: 'emphasis' });
    expect(result.essentials).toEqual({
      itinerary: { activityCount: 12 },
      budget: { actualMinor: 13_250_000, allocatedMinor: 24_000_000, currency: 'INR' },
      travellers: { memberCount: 4 },
      documents: { itemCount: 6 },
      photos: { albumCount: 0 },
    });
    expect(result.checklist).toEqual({ completed: 2, total: 3 });
    expect(result.weather).toEqual({ tempC: 12, location: 'Interlaken, CH' });
    expect(result.planB).toEqual({ title: 'Plan B', body: 'Visit Glacier Palace or explore Interlaken town.' });
  });

  it('shows a trip as Active while today falls within its dates', () => {
    const trip = makeTrip({ status: 'planning' });
    const result = assembleTripOverviewProps(
      { trip, spentMinor: 0, itineraryActivityCount: 0, travellerCount: 1, documentCount: 0, checklistItems: [], weather: null },
      LOCALE,
      '2026-06-15',
    );
    expect(result.status).toEqual({ label: 'Active', tone: 'muted' });
  });

  it('still gives an empty checklist (0 of 0) when there are no rows, so its card can open the checklist', () => {
    const trip = makeTrip({});
    const result = assembleTripOverviewProps(
      { trip, spentMinor: 0, itineraryActivityCount: 0, travellerCount: 1, documentCount: 0, checklistItems: [], weather: null },
      LOCALE,
      TODAY,
    );
    expect(result.checklist).toEqual({ completed: 0, total: 0 });
  });

  it('uses hero_image_url (not the local prototype crop) when a real photo exists', () => {
    const trip = makeTrip({ hero_image_url: 'https://example.com/switzerland.jpg' });
    const result = assembleTripOverviewProps(
      { trip, spentMinor: 0, itineraryActivityCount: 0, travellerCount: 1, documentCount: 0, checklistItems: [], weather: null },
      LOCALE,
      TODAY,
    );
    expect(result.heroImageSource).toEqual({ uri: 'https://example.com/switzerland.jpg' });
  });

  it('shows a placeholder date range and no duration label when the trip has no dates', () => {
    const trip = makeTrip({ start_date: null, end_date: null });
    const result = assembleTripOverviewProps(
      { trip, spentMinor: 0, itineraryActivityCount: 0, travellerCount: 1, documentCount: 0, checklistItems: [], weather: null },
      LOCALE,
      TODAY,
    );
    expect(result.dateRange).toBe('Dates not set');
    expect(result.durationLabel).toBeNull();
  });

  it('shows the single date it has and no duration label with only an end date', () => {
    const trip = makeTrip({ start_date: null, end_date: '2026-06-20' });
    const result = assembleTripOverviewProps(
      { trip, spentMinor: 0, itineraryActivityCount: 0, travellerCount: 1, documentCount: 0, checklistItems: [], weather: null },
      LOCALE,
      TODAY,
    );
    expect(result.dateRange).toBe('Until Jun 20');
    expect(result.durationLabel).toBeNull();
  });
});
