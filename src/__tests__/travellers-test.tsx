import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fetchTravellers, leaveTrip, removeTraveller, type Traveller } from '@/data/travellers';
import { TravellersScreen, type TravellersScreenProps } from '@/features/travellers/TravellersScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

const row = (id: string, name: string, owner = false) => ({ user_id: id, display_name: name, is_owner: owner, joined_at: '2026-06-10T12:00:00Z' });

describe('travellers data', () => {
  it('lists travellers, marking the owner and me', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: { destination: 'Dubai' } }],
      'rpc.list_trip_travellers': [{ data: [row('a', 'Asha', true), row('b', 'Ben')] }],
    });
    const data = await fetchTravellers(client, 't1', 'b', 'en-IN');
    expect(data.destination).toBe('Dubai');
    expect(data.travellers.map((t) => [t.name, t.isOwner, t.isMe])).toEqual([['Asha', true, false], ['Ben', false, true]]);
    expect(data.travellers[1].joinedLabel).toMatch('2026');
    expect(calls.find((c) => c.table === 'rpc')!.values).toEqual({ p_trip_id: 't1' });
  });

  it("fails for someone who isn't on the trip", async () => {
    const { client } = fakeSupabase({ 'trips.select': [{ data: { destination: 'Dubai' } }], 'rpc.list_trip_travellers': [{ data: [] }] });
    await expect(fetchTravellers(client, 't1', 'c', 'en-IN')).rejects.toThrow("aren't on this trip");
  });

  it('removes and leaves through the database functions', async () => {
    const { client, calls } = fakeSupabase({});
    await removeTraveller(client, 't1', 'b');
    await leaveTrip(client, 't1');
    await leaveTrip(client, 't1', 'b');
    expect(calls.map((c) => [c.op, c.values])).toEqual([
      ['remove_trip_traveller', { p_trip_id: 't1', p_user_id: 'b' }],
      ['leave_trip', { p_trip_id: 't1' }],
      ['leave_trip', { p_trip_id: 't1', p_new_owner: 'b' }],
    ]);
  });

  it('reports a refusal', async () => {
    const { client } = fakeSupabase({ 'rpc.leave_trip': [{ error: { message: 'refused' } }] });
    await expect(leaveTrip(client, 't1')).rejects.toEqual({ message: 'refused' });
  });
});

describe('TravellersScreen', () => {
  const person = (id: string, name: string, o: Partial<Traveller> = {}): Traveller => ({
    id, name, photoUrl: null, isOwner: false, isMe: false, joinedLabel: 'Jun 10, 2026', ...o,
  });
  const props = (travellers: Traveller[], o: Partial<TravellersScreenProps> = {}): TravellersScreenProps => ({
    destination: 'Dubai', travellers, working: false, errorMessage: null, onInvite: jest.fn(), onRemove: jest.fn(),
    onLeave: jest.fn(), onBack: jest.fn(), ...o,
  });
  const asOwner = [person('a', 'Asha', { isOwner: true, isMe: true }), person('b', 'Ben'), person('c', 'Chen')];
  const asMember = [person('a', 'Asha', { isOwner: true }), person('b', 'Ben', { isMe: true })];

  it('lets the owner remove someone only after confirming', async () => {
    const onRemove = jest.fn();
    await renderScreen(<TravellersScreen {...props(asOwner, { onRemove })} />);
    expect(screen.queryByTestId('traveller-remove-a')).toBeNull();
    await press('traveller-remove-b');
    expect(onRemove).not.toHaveBeenCalled();
    await press('traveller-remove-confirm-b');
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });

  it('makes the owner choose a new owner before leaving', async () => {
    const onLeave = jest.fn();
    await renderScreen(<TravellersScreen {...props(asOwner, { onLeave })} />);
    await press('travellers-leave');
    await press('travellers-leave-confirm');
    expect(onLeave).not.toHaveBeenCalled();
    await press('travellers-new-owner-c');
    await press('travellers-leave-confirm');
    expect(onLeave).toHaveBeenCalledWith('c');
  });

  it('lets a traveller leave after confirming, and not remove anyone', async () => {
    const onLeave = jest.fn();
    await renderScreen(<TravellersScreen {...props(asMember, { onLeave })} />);
    expect(screen.queryByTestId('traveller-remove-a')).toBeNull();
    await press('travellers-leave');
    await press('travellers-leave-cancel');
    expect(onLeave).not.toHaveBeenCalled();
    await press('travellers-leave');
    await press('travellers-leave-confirm');
    expect(onLeave).toHaveBeenCalledWith();
  });

  it('offers no leaving to an owner who is alone', async () => {
    await renderScreen(<TravellersScreen {...props([asOwner[0]])} />);
    expect(screen.queryByTestId('travellers-leave')).toBeNull();
    expect(screen.getByTestId('travellers-only-owner')).toBeTruthy();
  });
});
