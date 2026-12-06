/**
 * Regression test for the live bug found 2026-11-29: a trip created during the same session never
 * appeared on the Trips tab without a full app restart, because the route only fetched once on
 * mount and Expo Router keeps this screen mounted in the background (it's the Trips stack's anchor)
 * while Create Trip / Trip Overview are pushed on top of it.
 *
 * Two separate, deliberately simple checks, instead of one fragile full-render async test:
 *  1. `loadTripsListPage` (src/features/trips/useTripsList.ts) is a PURE async step with no React
 *     involved — tested directly, the same way src/data/trips.ts's createTrip is (no rendering).
 *  2. The "refetch on every focus, not just mount" wiring itself is checked by rendering the hook
 *     once and then invoking its captured `useFocusEffect` callback directly (simulating focus →
 *     blur → focus, exactly React Navigation's real cycle) and asserting `fetchUserTrips` is called
 *     again each time — proving the fix without depending on React's async re-render timing
 *     resolving before the test's own assertions run, which proved unreliable in this React
 *     19 + jest-expo setup during earlier iterations of this test.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { fetchUserTrips } from '@/data/trips';
import { loadTripsListPage, useTripsList } from '@/features/trips/useTripsList';
import { getSupabaseClient } from '@/lib/supabase/client';

jest.mock('@/data/trips', () => ({
  ...jest.requireActual('@/data/trips'),
  fetchUserTrips: jest.fn(),
}));

jest.mock('@/lib/supabase/client', () => ({
  getSupabaseClient: jest.fn(() => ({})),
}));

// Captures the exact callback `useTripsList` registers with `useFocusEffect` — enough to simulate
// focus/blur/refocus by direct invocation, without rendering. The captured-callback state has to
// live INSIDE the factory itself: Jest's hoisting of `jest.mock()` forbids (and silently breaks) a
// factory referencing an outer-scope variable that doesn't start with `mock` — `__runEffect` below
// is the accessor this file uses instead.
jest.mock('expo-router', () => {
  let effect: (() => void | (() => void)) | null = null;
  return {
    useFocusEffect: (cb: () => void | (() => void)) => {
      effect = cb;
    },
    __runEffect: () => effect?.(),
  };
});

const { __runEffect } = jest.requireMock('expo-router') as { __runEffect: () => void | (() => void) };

const mockFetchUserTrips = fetchUserTrips as jest.Mock;

const PARIS_TRIP = {
  id: 'paris-trip',
  owner_id: 'user-1',
  destination: 'Paris',
  start_date: null,
  end_date: null,
  status: 'planning',
  currency: 'INR',
  budget_allocated_minor: 0,
  budget_actual_minor: 0,
  budget_committed_minor: 0,
  hero_image_url: null,
  plan_b_body: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  mockFetchUserTrips.mockReset();
  (getSupabaseClient as jest.Mock).mockReset().mockReturnValue({});
});

describe('loadTripsListPage', () => {
  it('maps a successful fetch to an ok result', async () => {
    mockFetchUserTrips.mockResolvedValue([PARIS_TRIP]);
    const result = await loadTripsListPage('user-1');
    expect(result).toEqual({ status: 'ok', trips: [{ id: 'paris-trip', destination: 'Paris', dateRange: 'Dates not set' }] });
  });

  it('maps a successful fetch with zero trips to an ok, empty result', async () => {
    mockFetchUserTrips.mockResolvedValue([]);
    const result = await loadTripsListPage('user-1');
    expect(result).toEqual({ status: 'ok', trips: [] });
  });

  it('maps a failed fetch to an error result, not a thrown exception', async () => {
    mockFetchUserTrips.mockRejectedValue(new Error('boom'));
    const result = await loadTripsListPage('user-1');
    expect(result).toEqual({ status: 'error', message: "Couldn't load your trips. Please try again." });
  });
});

describe('loadTripsListPage with no connection', () => {
  it('shows the last saved list, marked as saved, and errors if there is none or the failure is something else', async () => {
    await AsyncStorage.clear();
    mockFetchUserTrips.mockRejectedValue(new TypeError('Network request failed'));
    expect((await loadTripsListPage('user-9')).status).toBe('error');

    mockFetchUserTrips.mockResolvedValue([PARIS_TRIP]);
    await loadTripsListPage('user-9');
    await new Promise<void>((resolve) => setImmediate(resolve));
    mockFetchUserTrips.mockRejectedValue(new TypeError('Network request failed'));
    const offline = await loadTripsListPage('user-9');
    expect(offline).toMatchObject({ status: 'ok', trips: [{ id: 'paris-trip', destination: 'Paris' }] });
    expect((offline as { savedAt?: number }).savedAt).toEqual(expect.any(Number));

    mockFetchUserTrips.mockRejectedValue({ message: 'permission denied' });
    expect((await loadTripsListPage('user-9')).status).toBe('error');
  });
});

describe('useTripsList (focus-refetch wiring)', () => {
  // "An existing trip appears after a fresh Trips screen load." — the first focus fetches once, and
  // proves `useFocusEffect` (not a plain one-time `useEffect`) is actually what's registered.
  it('fetches once when the effect first runs (the initial focus)', async () => {
    mockFetchUserTrips.mockResolvedValue([PARIS_TRIP]);
    await renderHookOnce(() => useTripsList('user-1'));
    __runEffect();
    expect(mockFetchUserTrips).toHaveBeenCalledTimes(1);
    expect(mockFetchUserTrips).toHaveBeenCalledWith(expect.anything(), 'user-1');
  });

  // "A newly created trip appears in Trips without requiring a sign-out or app restart." — this is
  // the exact bug: returning to an already-mounted screen (blur, then focus again) must trigger a
  // real refetch, not reuse whatever was fetched before the trip was created.
  it('fetches again on refocus — simulating navigating back after creating a trip elsewhere', async () => {
    mockFetchUserTrips.mockResolvedValue([]);
    await renderHookOnce(() => useTripsList('user-1'));

    const cleanup = __runEffect(); // initial focus: nothing exists yet
    expect(mockFetchUserTrips).toHaveBeenCalledTimes(1);

    if (typeof cleanup === 'function') cleanup(); // blur (navigating to Create Trip)
    __runEffect(); // refocus (navigating back, after Create Trip succeeded)
    expect(mockFetchUserTrips).toHaveBeenCalledTimes(2);
  });

  it('refetches on every subsequent focus too, not just the second time', async () => {
    mockFetchUserTrips.mockResolvedValue([]);
    await renderHookOnce(() => useTripsList('user-1'));

    for (let i = 0; i < 3; i += 1) {
      const cleanup = __runEffect();
      if (typeof cleanup === 'function') cleanup();
    }
    expect(mockFetchUserTrips).toHaveBeenCalledTimes(3);
  });

  it('does not fetch at all without a signed-in user', async () => {
    await renderHookOnce(() => useTripsList(null));
    __runEffect();
    expect(mockFetchUserTrips).not.toHaveBeenCalled();
  });
});

/**
 * Invokes a hook once, outside any real screen, purely to run it far enough that `useFocusEffect`
 * gets called and its callback captured above — React requires hooks to run inside a component, so
 * this is the smallest function component that does nothing else (no Screen/SafeAreaProvider/icons,
 * so none of that dependency chain is involved). The async fetch/setState cycle that follows is
 * intentionally never awaited here — this suite only asserts synchronous facts (the effect was
 * registered, the mock was called N times), which don't depend on that promise ever resolving.
 */
async function renderHookOnce(hook: () => void) {
  function HookHost() {
    hook();
    return <Text>hook host</Text>;
  }
  // React 19's commit here is itself `setImmediate`-scheduled even for the first render (seen via
  // its own internal "Immediate" traces while debugging this file) — the sync `act(() => render(...))`
  // overload returns before that commit actually runs, so `useFocusEffect` never gets called in time.
  // Awaiting one `setImmediate` tick inside an async `act()` lets that deferred commit actually flush.
  await act(async () => {
    render(<HookHost />);
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
  });
}
