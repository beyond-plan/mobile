import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ActivityFormScreen } from '@/features/itinerary/ActivityFormScreen';
import { fromClockTime, toClockTime } from '@/lib/timeOfDay';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const noop = () => {};

describe('clock arithmetic', () => {
  it.each([
    ['00:00', 12, 0, 'AM'],
    ['00:30', 12, 30, 'AM'],
    ['08:05', 8, 5, 'AM'],
    ['12:00', 12, 0, 'PM'],
    ['13:45', 1, 45, 'PM'],
    ['23:55', 11, 55, 'PM'],
  ] as const)('%s is %i:%i %s, and back', (time, hour, minute, period) => {
    expect(toClockTime(time)).toEqual({ hour, minute, period });
    expect(fromClockTime({ hour, minute, period })).toBe(time);
  });

  it('is null for no time or nonsense', () => {
    expect(toClockTime('')).toBeNull();
    expect(toClockTime('25:00')).toBeNull();
  });
});

const changes = jest.fn();

function Form({ initial = '' }) {
  const [time, setTime] = useState(initial);
  return (
    <ActivityFormScreen
      mode="add" destination="Tokyo" tripDateRange="Jan 10 – Jan 15" tripStartDate="2027-01-10" tripEndDate="2027-01-15"
      kind="activity" onKindChange={noop} title="" onTitleChange={noop} subtitle="" onSubtitleChange={noop}
      date="" onDateChange={noop} time={time} onTimeChange={(value) => { changes(value); setTime(value); }}
      fieldErrors={null} errorMessage={null} submitting={false} onSubmit={noop} onBack={noop}
    />
  );
}

describe('activity time', () => {
  beforeEach(() => changes.mockClear());

  it('builds a time from hour, minutes and AM/PM, then closes on Done', async () => {
    await renderScreen(<Form />);
    expect(screen.getByLabelText('Time: not set')).toBeTruthy();
    await press('activity-form-time');
    await press('activity-form-time-panel-hour-8');
    expect(changes).toHaveBeenLastCalledWith('08:00');
    await press('activity-form-time-panel-minute-30');
    await press('activity-form-time-panel-pm');
    expect(changes).toHaveBeenLastCalledWith('20:30');
    expect(screen.getByTestId('activity-form-time').props.accessibilityLabel).toMatch(/^Time: 08:30\s?pm$/i);
    await press('activity-form-time-panel-done');
    expect(screen.queryByTestId('activity-form-time-panel')).toBeNull();
  });

  it('keeps minutes between the steps until a minute is tapped', async () => {
    await renderScreen(<Form initial="08:07" />);
    await press('activity-form-time');
    await press('activity-form-time-panel-pm');
    expect(changes).toHaveBeenLastCalledWith('20:07');
  });

  it('shows the calendar or the time picker, never both', async () => {
    await renderScreen(<Form />);
    await press('activity-form-time');
    await press('activity-form-date');
    expect(screen.queryByTestId('activity-form-time-panel')).toBeNull();
    expect(screen.getByTestId('activity-form-calendar')).toBeTruthy();
    await press('activity-form-time');
    expect(screen.queryByTestId('activity-form-calendar')).toBeNull();
    expect(screen.getByTestId('activity-form-time-panel')).toBeTruthy();
  });
});
