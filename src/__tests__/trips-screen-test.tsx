import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TripsScreen } from '@/features/trips/TripsScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

function baseProps(overrides: Partial<Parameters<typeof TripsScreen>[0]> = {}) {
  return { trips: null, errorMessage: null, onCreateTrip: jest.fn(), onRetry: jest.fn(), ...overrides };
}

describe('TripsScreen', () => {
  it('loading: shows a restrained loading state and nothing else', async () => {
    await renderScreen(<TripsScreen {...baseProps({ trips: null, errorMessage: null })} />);
    expect(screen.getByTestId('trips-loading')).toBeTruthy();
    expect(screen.queryByTestId('trips-create')).toBeNull();
    expect(screen.queryByTestId('trips-empty-state')).toBeNull();
    expect(screen.queryByTestId('trips-load-error')).toBeNull();
  });

  it('error: shows the error message and Retry, and NOT the empty state (the states are mutually exclusive)', async () => {
    const onRetry = jest.fn();
    // Mirrors the exact bug reported: a failed load that also carries an empty trips array must
    // still resolve to the error state alone, never both at once.
    await renderScreen(<TripsScreen {...baseProps({ trips: [], errorMessage: "Couldn't load your trips. Please try again.", onRetry })} />);
    expect(screen.getByTestId('trips-load-error')).toBeTruthy();
    expect(screen.getByTestId('trips-error')).toBeTruthy();
    expect(screen.getByText("Couldn't load your trips. Please try again.")).toBeTruthy();
    expect(screen.getByTestId('trips-retry')).toBeTruthy();
    expect(screen.queryByTestId('trips-empty-state')).toBeNull();
    expect(screen.queryByText('No trips yet')).toBeNull();
    expect(screen.queryByTestId('trips-loading')).toBeNull();
  });

  it('error: Retry calls onRetry', async () => {
    const onRetry = jest.fn();
    await renderScreen(<TripsScreen {...baseProps({ errorMessage: 'Something went wrong.', onRetry })} />);
    await fireEvent.press(screen.getByTestId('trips-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('empty: shows the cohesive empty-state card with exactly one "Create your first trip" button, and no error', async () => {
    const onCreateTrip = jest.fn();
    await renderScreen(<TripsScreen {...baseProps({ trips: [], errorMessage: null, onCreateTrip })} />);
    expect(screen.getByTestId('trips-empty-state')).toBeTruthy();
    expect(screen.getByText('No trips yet')).toBeTruthy();
    expect(screen.getByText('Create your first trip to start organizing your plans.')).toBeTruthy();
    expect(screen.getAllByTestId('trips-create')).toHaveLength(1); // no duplicate Create Trip buttons
    expect(screen.getByText('Create your first trip')).toBeTruthy();
    expect(screen.queryByTestId('trips-load-error')).toBeNull();
    expect(screen.queryByText('Placeholder: no approved design yet.')).toBeNull();
  });

  it('empty: navigates to Create Trip', async () => {
    const onCreateTrip = jest.fn();
    await renderScreen(<TripsScreen {...baseProps({ trips: [], onCreateTrip })} />);
    await fireEvent.press(screen.getByTestId('trips-create'));
    expect(onCreateTrip).toHaveBeenCalledTimes(1);
  });

  it('list: shows the trip list (not the empty state) and exactly one Create Trip button', async () => {
    const trips = [
      { id: 'sample-switzerland', destination: 'Switzerland', dateRange: 'Jun 10 – Jun 20' },
      { id: 'sample-dubai', destination: 'Dubai', dateRange: 'Aug 14 – Aug 18' },
    ];
    await renderScreen(<TripsScreen {...baseProps({ trips })} />);
    expect(screen.queryByTestId('trips-empty-state')).toBeNull();
    expect(screen.getByTestId('trips-row-sample-switzerland')).toBeTruthy();
    expect(screen.getByTestId('trips-row-sample-dubai')).toBeTruthy();
    expect(screen.getByText('Switzerland')).toBeTruthy();
    expect(screen.getByText('Jun 10 – Jun 20')).toBeTruthy();
    expect(screen.getAllByTestId('trips-create')).toHaveLength(1);
    expect(screen.getByText('Create a trip')).toBeTruthy(); // the list's entry point, not the empty state's wording
  });

  it('list: navigates to Create Trip', async () => {
    const onCreateTrip = jest.fn();
    const trips = [{ id: 'sample-switzerland', destination: 'Switzerland', dateRange: 'Jun 10 – Jun 20' }];
    await renderScreen(<TripsScreen {...baseProps({ trips, onCreateTrip })} />);
    await fireEvent.press(screen.getByTestId('trips-create'));
    expect(onCreateTrip).toHaveBeenCalledTimes(1);
  });
});
