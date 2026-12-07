import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ChecklistRoute from '@/app/(tabs)/trips/[tripId]/checklist';
import { ExpenseFormContainer } from '@/features/budget/ExpenseFormContainer';
import { loadOutbox } from '@/lib/outbox';
import { resetOutboxStatus } from '@/lib/outboxStatus';
import { getSupabaseClient } from '@/lib/supabase/client';
import { fakeSupabase } from '@/test-support/fakeSupabase';

jest.mock('expo-router', () => ({
  router: { canGoBack: jest.fn(() => true), back: jest.fn(), replace: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => ({ tripId: 't' }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(cb, []);
  },
}));
jest.mock('@/lib/supabase/client', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('@/lib/supabase/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'a' } } }) }));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const offline = { message: 'Network request failed' };
const flush = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

beforeEach(async () => {
  await AsyncStorage.clear();
  resetOutboxStatus();
  jest.mocked(router.back).mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('checklist with no connection', () => {
  const online = () => ({
    'trips.select': [{ data: { id: 't', destination: 'Goa' } }],
    'checklist_items.select': [{ data: [{ id: 'i1', label: 'Passport', is_completed: false, position: 0 }] }],
  });

  it('keeps a tick made offline and queues it to send later', async () => {
    jest.mocked(getSupabaseClient).mockReturnValue(fakeSupabase({ ...online(), 'checklist_items.update': [{ error: offline }] }).client);
    await wrap(<ChecklistRoute />);
    await waitFor(() => expect(screen.getByTestId('checklist-toggle-i1')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('checklist-toggle-i1'));
    await waitFor(async () => expect(await loadOutbox('a')).toHaveLength(1));
    expect((await loadOutbox('a'))[0].op).toEqual({ type: 'checklist.done', itemId: 'i1', done: true });
    expect(screen.queryByTestId('checklist-error')).toBeNull(); // no "couldn't save" error
    expect(screen.getByTestId('pending-notice')).toBeTruthy();
    expect(screen.getByTestId('checklist-toggle-i1').props.accessibilityState?.checked).toBe(true);
  });

  it('still rolls back and says so when the server refuses (not a connection problem)', async () => {
    jest.mocked(getSupabaseClient).mockReturnValue(fakeSupabase({ ...online(), 'checklist_items.update': [{ error: { code: '42501', message: 'denied' } }] }).client);
    await wrap(<ChecklistRoute />);
    await waitFor(() => expect(screen.getByTestId('checklist-toggle-i1')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('checklist-toggle-i1'));
    await waitFor(() => expect(screen.getByTestId('checklist-error')).toBeTruthy());
    expect(await loadOutbox('a')).toEqual([]);
  });
});

describe('adding an expense with no connection', () => {
  const TRIP = { data: { id: 't', owner_id: 'a', destination: 'Goa', currency: 'INR' } };
  const MEMBERS = { data: [{ user_id: 'a', display_name: 'Asha' }] };

  it('opens from the saved copy, queues the expense, and goes back', async () => {
    // First, online: the form's trip details are saved on the phone.
    jest.mocked(getSupabaseClient).mockReturnValue(fakeSupabase({ 'trips.select': [TRIP], 'rpc.list_trip_travellers': [MEMBERS] }).client);
    const first = await wrap(<ExpenseFormContainer tripId="t" expenseId={null} />);
    await waitFor(() => expect(screen.getByTestId('expense-form-amount')).toBeTruthy());
    await flush();
    await first.unmount();

    // Then, offline: loading fails, the saved copy opens, and Add queues the expense.
    jest.mocked(getSupabaseClient).mockReturnValue(
      fakeSupabase({ 'trips.select': [{ error: offline }], 'rpc.list_trip_travellers': [{ error: offline }], 'expenses.insert': [{ error: offline }] }).client,
    );
    await wrap(<ExpenseFormContainer tripId="t" expenseId={null} />);
    await waitFor(() => expect(screen.getByTestId('expense-form-amount')).toBeTruthy());
    await fireEvent.changeText(screen.getByTestId('expense-form-amount'), '250');
    await fireEvent.changeText(screen.getByTestId('expense-form-description'), 'Taxi');
    await fireEvent.press(screen.getByTestId('expense-form-submit'));
    await waitFor(async () => expect(await loadOutbox('a')).toHaveLength(1));
    const queued = (await loadOutbox('a'))[0].op;
    expect(queued).toMatchObject({ type: 'expense.add', tripId: 't', currency: 'INR', input: { amount: '250', description: 'Taxi' } });
    expect((queued as { expenseId: string }).expenseId).toMatch(/^[0-9a-f-]{36}$/);
    expect(router.back).toHaveBeenCalled();
    expect(screen.queryByTestId('expense-form-error')).toBeNull();
  });

  it('cannot open with no connection and no saved copy', async () => {
    jest.mocked(getSupabaseClient).mockReturnValue(fakeSupabase({ 'trips.select': [{ error: offline }], 'rpc.list_trip_travellers': [{ error: offline }] }).client);
    await wrap(<ExpenseFormContainer tripId="t" expenseId={null} />);
    await waitFor(() => expect(screen.getByTestId('expense-form-load-error')).toBeTruthy());
  });
});
