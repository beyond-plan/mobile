import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { SAMPLE_NEXT_TRIP_ID } from '@/__fixtures__/home';
import { validateCreateTripInput, type CreateTripInput } from '@/data/trips';
import { deleteTrip, fetchTripEditData, TripUpdateBlockedError, updateTrip } from '@/data/tripEditing';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';
import { CreateTripScreen, type CreateTripScreenProps } from '@/features/trips/CreateTripScreen';
import { DeleteTripScreen, tripDeletionEffects } from '@/features/trips/DeleteTripScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const OWNER = 'user-1';

const input = (o: Partial<CreateTripInput> = {}): CreateTripInput => ({
  destination: 'Dubai', startDate: '2027-01-10', endDate: '2027-01-15', budgetAmount: '1500.50', currency: 'INR', ...o,
});

const day = (id: string, date: string, activities = 0) => ({
  id, date, itinerary_activities: Array.from({ length: activities }, (_, i) => ({ id: `${id}-${i}` })),
});

const current = (o: { currency?: string; expenses?: number; days?: unknown[] } = {}) => ({
  data: {
    currency: o.currency ?? 'INR',
    expenses: Array.from({ length: o.expenses ?? 0 }, (_, i) => ({ id: `e${i}` })),
    itinerary_days: o.days ?? [],
  },
});

const ops = (calls: { table: string; op: string }[]) => calls.map((c) => `${c.table}.${c.op}`);

describe('fetchTripEditData', () => {
  it('turns the saved trip into form values, counting the other travellers', async () => {
    const { client } = fakeSupabase({
      'trips.select': [
        {
          data: {
            id: 't1', owner_id: OWNER, destination: 'Dubai', start_date: null, end_date: null, currency: 'INR',
            budget_allocated_minor: 150050, trip_members: [{ user_id: OWNER }, { user_id: 'user-2' }], expenses: [{ id: 'e1' }],
          },
        },
      ],
    });
    await expect(fetchTripEditData(client, 't1')).resolves.toEqual({
      id: 't1', ownerId: OWNER, hasExpenses: true, otherTravellerCount: 1,
      input: { destination: 'Dubai', startDate: '', endDate: '', budgetAmount: '1500.5', currency: 'INR', planB: '', country: null, firstNights: null, extraStops: [] },
    });
  });
});

describe('Plan B notes', () => {
  const saved = async (planB: string) => {
    const { client, calls } = fakeSupabase({ 'trips.select': [current()], 'trips.update': [{ data: [{ id: 't1' }] }] });
    await updateTrip(client, 't1', input({ planB }), 'en-IN');
    return (calls[1].values as { plan_b_body: string | null }).plan_b_body;
  };

  it('saves the text trimmed, and removes it when blank', async () => {
    await expect(saved('  Museum if it rains \n')).resolves.toBe('Museum if it rains');
    await expect(saved('   ')).resolves.toBeNull();
  });

  it('allows 500 characters, counting an emoji once', () => {
    expect(validateCreateTripInput(input({ planB: '🌧'.repeat(500) }))).toBeNull();
    expect(validateCreateTripInput(input({ planB: 'x'.repeat(501) }))).toEqual({ planB: 'Use 500 characters or fewer.' });
  });

  it('shows the field only where it is asked for', async () => {
    const onChange = jest.fn();
    const noop = () => {};
    const props: CreateTripScreenProps = {
      destinationQuery: 'Dubai', onDestinationQueryChange: noop, destinationConfirmed: true, onSelectDestination: noop,
      onChangeDestination: noop, startDate: '', onStartDateChange: noop, endDate: '', onEndDateChange: noop,
      budgetAmount: '', onBudgetAmountChange: noop, currency: 'INR', onCurrencyChange: noop, fieldErrors: null,
      errorMessage: null, submitting: false, onSubmit: noop, onBack: noop,
    };
    const view = await renderScreen(<CreateTripScreen {...props} />);
    expect(screen.queryByTestId('edit-trip-plan-b')).toBeNull();
    await view.unmount();
    await renderScreen(<CreateTripScreen {...props} planB={{ value: '', onChange }} />);
    await fireEvent.changeText(screen.getByLabelText('Plan B (optional)'), 'Museum');
    expect(onChange).toHaveBeenCalledWith('Museum');
  });
});

describe('updateTrip', () => {
  it('saves the values, with a blank budget stored as zero', async () => {
    const { client, calls } = fakeSupabase({ 'trips.select': [current()], 'trips.update': [{ data: [{ id: 't1' }] }] });
    await updateTrip(client, 't1', input({ budgetAmount: '' }), 'en-IN');
    expect(ops(calls)).toEqual(['trips.select', 'trips.update']);
    expect(calls[1].values).toEqual({
      destination: 'Dubai', start_date: '2027-01-10', end_date: '2027-01-15', currency: 'INR', budget_allocated_minor: 0,
    });
  });

  it('refuses dates that would leave activities outside the trip, saving nothing', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [current({ days: [day('late', '2027-01-20', 2), day('early', '2027-01-09', 1), day('in', '2027-01-12', 1)] })],
    });
    const failure = await updateTrip(client, 't1', input(), 'en-IN').catch((e) => e);
    expect(failure).toBeInstanceOf(TripUpdateBlockedError);
    expect(failure.field).toBe('dates');
    expect(failure.message).toMatch(/9.*20/);
    expect(ops(calls)).toEqual(['trips.select']);
  });

  it('removes only empty days left outside the new dates', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [current({ days: [day('empty', '2027-01-20'), day('in', '2027-01-15', 1), day('inEmpty', '2027-01-10')] })],
      'trips.update': [{ data: [{ id: 't1' }] }],
    });
    await updateTrip(client, 't1', input(), 'en-IN');
    expect(ops(calls)).toEqual(['trips.select', 'trips.update', 'itinerary_days.delete']);
    expect(calls[2].filters).toEqual([['in', 'id', ['empty']]]);
  });

  it('refuses a new currency once there are expenses, but allows it before', async () => {
    const locked = fakeSupabase({ 'trips.select': [current({ expenses: 1 })] });
    await expect(updateTrip(locked.client, 't1', input({ currency: 'USD' }), 'en-IN')).rejects.toMatchObject({ field: 'currency' });
    expect(ops(locked.calls)).toEqual(['trips.select']);

    const open = fakeSupabase({ 'trips.select': [current()], 'trips.update': [{ data: [{ id: 't1' }] }] });
    await updateTrip(open.client, 't1', input({ currency: 'USD' }), 'en-IN');
    expect(open.calls[1].values).toMatchObject({ currency: 'USD', budget_allocated_minor: 150050 });
  });

  it('treats an update that changes no row as a failure', async () => {
    const { client } = fakeSupabase({ 'trips.select': [current()], 'trips.update': [{ data: [] }] });
    await expect(updateTrip(client, 't1', input(), 'en-IN')).rejects.toThrow('not found or not editable');
  });
});

describe('deleteTrip', () => {
  const trip = (owner: string, paths: string[]) => ({ data: { owner_id: owner, documents: paths.map((p) => ({ storage_path: p })) } });

  it('removes the stored files, then the trip', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [trip(OWNER, ['t1/a.pdf', 't1/b.jpg'])],
      'trips.delete': [{ data: [{ id: 't1' }] }],
    });
    await deleteTrip(client, OWNER, 't1');
    expect(ops(calls)).toEqual(['trips.select', 'storage:trip-documents.remove', 'trips.delete']);
    expect(calls[1].values).toEqual(['t1/a.pdf', 't1/b.jpg']);
    expect(calls[2].filters).toEqual([['eq', 'id', 't1']]);
  });

  it("touches nothing for someone who isn't the owner", async () => {
    const { client, calls } = fakeSupabase({ 'trips.select': [trip(OWNER, ['t1/a.pdf'])] });
    await expect(deleteTrip(client, 'user-2', 't1')).rejects.toThrow('Trail Captain');
    expect(ops(calls)).toEqual(['trips.select']);
  });

  it('keeps the trip if its files cannot be removed', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [trip(OWNER, ['t1/a.pdf'])],
      'storage.remove': [{ error: { message: 'network' } }],
    });
    await expect(deleteTrip(client, OWNER, 't1')).rejects.toEqual({ message: 'network' });
    expect(calls.some((c) => c.op === 'delete')).toBe(false);
  });

  it('treats a delete that removes no row as a failure', async () => {
    const { client } = fakeSupabase({ 'trips.select': [trip(OWNER, [])], 'trips.delete': [{ data: [] }] });
    await expect(deleteTrip(client, OWNER, 't1')).rejects.toThrow('not found or not deletable');
  });
});

describe('Edit and delete screens', () => {
  const form = (o: Partial<CreateTripScreenProps> = {}): CreateTripScreenProps => ({
    destinationQuery: 'Dubai', onDestinationQueryChange: jest.fn(), destinationConfirmed: true, onSelectDestination: jest.fn(),
    onChangeDestination: jest.fn(), startDate: '2027-01-10', onStartDateChange: jest.fn(), endDate: '2027-01-15',
    onEndDateChange: jest.fn(), budgetAmount: '', onBudgetAmountChange: jest.fn(), currency: 'INR', onCurrencyChange: jest.fn(),
    fieldErrors: null, errorMessage: null, submitting: false, onSubmit: jest.fn(), onBack: jest.fn(), ...o,
  });

  it('Create Trip has no delete button', async () => {
    await renderScreen(<CreateTripScreen {...form()} />);
    expect(screen.queryByTestId('edit-trip-delete')).toBeNull();
  });

  it('Edit trip offers delete, and a locked currency cannot be opened', async () => {
    const onDeleteTrip = jest.fn();
    await renderScreen(<CreateTripScreen {...form({ currencyLockedMessage: 'Locked because of expenses.', onDeleteTrip })} />);
    await fireEvent.press(screen.getByTestId('create-trip-currency-toggle'));
    expect(screen.queryByTestId('create-trip-currency-option-USD')).toBeNull();
    expect(screen.getByText('Locked because of expenses.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('edit-trip-delete'));
    expect(onDeleteTrip).toHaveBeenCalledTimes(1);
  });

  it('says who else is affected', () => {
    expect(tripDeletionEffects(0).join(' ')).not.toMatch(/traveller/);
    expect(tripDeletionEffects(1).join(' ')).toMatch('1 other traveller loses access.');
    expect(tripDeletionEffects(3).join(' ')).toMatch('3 other travellers lose access.');
  });

  it('deletes only from the confirm button; Cancel goes back', async () => {
    const onDelete = jest.fn();
    const onBack = jest.fn();
    await renderScreen(<DeleteTripScreen destination="Dubai" otherTravellerCount={0} deleting={false} errorMessage={null} onDelete={onDelete} onBack={onBack} />);
    await fireEvent.press(screen.getByTestId('delete-trip-cancel'));
    expect(onBack).toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-trip-confirm'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('the "…" button opens Edit trip only when the owner is given it', async () => {
    const onEditTrip = jest.fn();
    await renderScreen(<TripOverviewScreen {...tripOverviewFixtures[SAMPLE_NEXT_TRIP_ID]} onBack={jest.fn()} onEditTrip={onEditTrip} />);
    await fireEvent.press(screen.getByLabelText('Edit trip'));
    expect(onEditTrip).toHaveBeenCalled();
  });
});
