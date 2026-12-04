import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CalendarMonth } from '@/components/ui';
import { ExpenseFormScreen, type ExpenseFormScreenProps } from '@/features/budget/ExpenseFormScreen';
import { ActivityFormScreen, type ActivityFormScreenProps } from '@/features/itinerary/ActivityFormScreen';
import { CreateTripScreen } from '@/features/trips/CreateTripScreen';
import { monthWeeks, shiftMonth } from '@/lib/calendar';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const noop = () => {};

describe('month arithmetic', () => {
  it('lays a month out in weeks starting on Sunday', () => {
    const weeks = monthWeeks('2027-01'); // 1 January 2027 is a Friday
    expect(weeks[0]).toEqual([null, null, null, null, null, '2027-01-01', '2027-01-02']);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(monthWeeks('2028-02').flat().filter(Boolean)).toHaveLength(29);
  });

  it('moves across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });
});

describe('CalendarMonth', () => {
  it('only picks days inside the allowed range', async () => {
    const onSelect = jest.fn();
    await renderScreen(<CalendarMonth value="2027-01-12" min="2027-01-10" max="2027-02-03" onSelect={onSelect} testID="cal" />);
    await press('cal-day-2027-01-09');
    await press('cal-previous'); // nothing earlier to show
    await press('cal-day-2027-01-10');
    expect(onSelect.mock.calls).toEqual([['2027-01-10']]);
    await press('cal-next');
    await press('cal-day-2027-02-04');
    await press('cal-day-2027-02-03');
    expect(onSelect).toHaveBeenLastCalledWith('2027-02-03');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("opens on the range when the chosen day isn't in it", async () => {
    await renderScreen(<CalendarMonth value="2020-05-01" min="2027-03-10" max="2027-03-20" onSelect={noop} testID="cal" />);
    expect(screen.getByTestId('cal-day-2027-03-10')).toBeTruthy();
  });
});

function TripDates({ start = '', end = '' }) {
  const [startDate, setStart] = useState(start);
  const [endDate, setEnd] = useState(end);
  return (
    <CreateTripScreen
      destinationQuery="" onDestinationQueryChange={noop} destinationConfirmed={false} onSelectDestination={noop}
      onChangeDestination={noop} startDate={startDate} onStartDateChange={setStart} endDate={endDate} onEndDateChange={setEnd}
      budgetAmount="" onBudgetAmountChange={noop} currency="INR" onCurrencyChange={noop} fieldErrors={null}
      errorMessage={null} submitting={false} onSubmit={noop} onBack={noop}
    />
  );
}

describe('trip dates', () => {
  it('asks for the end date after the start date, with earlier days unavailable', async () => {
    await renderScreen(<TripDates start="2027-01-05" />);
    await press('create-trip-start-date');
    await press('create-trip-start-calendar-day-2027-01-10');
    expect(screen.queryByTestId('create-trip-start-calendar')).toBeNull();
    expect(screen.getByLabelText('Start date: Jan 10, 2027')).toBeTruthy();
    await press('create-trip-end-calendar-day-2027-01-09');
    expect(screen.getByLabelText('End date: not set')).toBeTruthy();
    await press('create-trip-end-calendar-day-2027-01-15');
    expect(screen.queryByTestId('create-trip-end-calendar')).toBeNull();
    expect(screen.getByLabelText('End date: Jan 15, 2027')).toBeTruthy();
  });

  it('keeps an end date that is still valid, and clears one that no longer is', async () => {
    await renderScreen(<TripDates start="2027-01-10" end="2027-01-15" />);
    await press('create-trip-start-date');
    await press('create-trip-start-calendar-day-2027-01-12');
    expect(screen.getByLabelText('End date: Jan 15, 2027')).toBeTruthy();
    expect(screen.queryByTestId('create-trip-end-calendar')).toBeNull();

    await press('create-trip-start-date');
    await press('create-trip-start-calendar-day-2027-01-20');
    expect(screen.getByLabelText('End date: not set')).toBeTruthy();
    expect(screen.getByTestId('create-trip-end-calendar')).toBeTruthy();
  });
});

describe('activity and expense dates', () => {
  it('limits an activity to the trip dates', async () => {
    const onDateChange = jest.fn();
    const props: ActivityFormScreenProps = {
      mode: 'add', destination: 'Dubai', tripDateRange: 'Jan 10 – Jan 15', tripStartDate: '2027-01-10', tripEndDate: '2027-01-15',
      kind: 'flight', onKindChange: noop, title: '', onTitleChange: noop, subtitle: '', onSubtitleChange: noop, date: '',
      onDateChange, time: '', onTimeChange: noop, fieldErrors: null, errorMessage: null, submitting: false, onSubmit: noop, onBack: noop,
    };
    await renderScreen(<ActivityFormScreen {...props} />);
    await press('activity-form-date');
    await press('activity-form-calendar-day-2027-01-16');
    expect(onDateChange).not.toHaveBeenCalled();
    await press('activity-form-calendar-day-2027-01-11');
    expect(onDateChange).toHaveBeenCalledWith('2027-01-11');
  });

  const expense = (o: Partial<ExpenseFormScreenProps> = {}): ExpenseFormScreenProps => ({
    mode: 'add', destination: 'Dubai', currency: 'INR', amount: '', onAmountChange: noop, description: '', onDescriptionChange: noop,
    spentOn: '2027-01-11', onSpentOnChange: noop, fieldErrors: null, errorMessage: null, submitting: false, onSubmit: noop, onBack: noop, ...o,
  });

  it('picks any day for an expense', async () => {
    const onSpentOnChange = jest.fn();
    await renderScreen(<ExpenseFormScreen {...expense({ onSpentOnChange })} />);
    await press('expense-form-date');
    await press('expense-form-calendar-day-2027-01-02');
    expect(onSpentOnChange).toHaveBeenCalledWith('2027-01-02');
  });

  it("doesn't open for someone else's expense", async () => {
    await renderScreen(<ExpenseFormScreen {...expense({ mode: 'view' })} />);
    await press('expense-form-date').catch(noop);
    expect(screen.queryByTestId('expense-form-calendar')).toBeNull();
  });
});
