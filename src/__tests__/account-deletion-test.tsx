import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { deleteMyAccount, isDeleteConfirmed } from '@/data/account';
import { ExpenseFormScreen } from '@/features/budget/ExpenseFormScreen';
import { DeleteAccountScreen, type DeleteAccountScreenProps } from '@/features/profile/DeleteAccountScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const ME = 'user-1';

describe('deleteMyAccount', () => {
  it('removes the files of trips only I am on and my private files, then deletes the account, then signs out here', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [
        {
          data: [
            { id: 'solo', trip_members: [{ user_id: ME }] },
            { id: 'shared', trip_members: [{ user_id: ME }, { user_id: 'user-2' }] },
          ],
        },
      ],
      'documents.select': [
        { data: [{ storage_path: 'solo/1-a-passport.pdf' }, { storage_path: 'solo/2-b-visa.jpg' }] },
        { data: [{ id: 'p1', storage_path: 'shared/9-x-visa.pdf' }] },
      ],
      'storage.remove': [{}],
      'rpc.delete_my_account': [{}],
    });
    await deleteMyAccount(client, ME);

    expect(calls.map((c) => `${c.table}.${c.op}`)).toEqual([
      'trips.select',
      'documents.select',
      'documents.select',
      'storage:trip-documents.remove',
      'documents.delete',
      'personal_documents.select',
      'storage:profile-photos.list',
      'rpc.delete_my_account',
      'auth.signOut',
    ]);
    // The solo trip's files and my private ones; shared documents on a handed-over trip stay with it.
    expect(calls[1].filters).toEqual([['in', 'trip_id', ['solo']]]);
    expect(calls[2].filters).toEqual([['eq', 'uploaded_by', ME], ['eq', 'shared', false]]);
    expect(calls[3].values).toEqual(['solo/1-a-passport.pdf', 'solo/2-b-visa.jpg', 'shared/9-x-visa.pdf']);
    expect(calls[4].filters).toEqual([['in', 'id', ['p1']]]);
    // The account no longer exists on the server, so only this device's session is cleared.
    expect(calls[8].values).toEqual({ scope: 'local' });
  });

  it('skips file removal when no trip will be deleted', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [{ id: 'shared', trip_members: [{ user_id: ME }, { user_id: 'user-2' }] }] }],
      'rpc.delete_my_account': [{}],
    });
    await deleteMyAccount(client, ME);
    expect(calls.map((c) => `${c.table}.${c.op}`)).toEqual(['trips.select', 'documents.select', 'personal_documents.select', 'storage:profile-photos.list', 'rpc.delete_my_account', 'auth.signOut']);
  });

  it('deletes every file in my photo folder before the account', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [] }],
      'storage.list': [{ data: [{ name: '1.jpg' }, { name: '2.jpg' }] }],
    });
    await deleteMyAccount(client, ME);
    expect(calls[4]).toMatchObject({ table: 'storage:profile-photos', op: 'remove', values: [`${ME}/1.jpg`, `${ME}/2.jpg`] });
    expect(calls[5].op).toBe('delete_my_account');
  });

  it('stops before deleting the account if removing files fails', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [{ id: 'solo', trip_members: [{ user_id: ME }] }] }],
      'documents.select': [{ data: [{ storage_path: 'solo/1-a-passport.pdf' }] }],
      'storage.remove': [{ error: { message: 'network' } }],
    });
    await expect(deleteMyAccount(client, ME)).rejects.toEqual({ message: 'network' });
    expect(calls.some((c) => c.table === 'rpc')).toBe(false);
  });

  it('does not sign out if the account deletion itself fails', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [] }],
      'rpc.delete_my_account': [{ error: { message: 'failed' } }],
    });
    await expect(deleteMyAccount(client, ME)).rejects.toEqual({ message: 'failed' });
    expect(calls.some((c) => c.table === 'auth')).toBe(false);
  });
});

describe('DeleteAccountScreen', () => {
  function baseProps(overrides: Partial<DeleteAccountScreenProps> = {}): DeleteAccountScreenProps {
    return {
      confirmation: '',
      onConfirmationChange: jest.fn(),
      canDelete: false,
      deleting: false,
      errorMessage: null,
      onDelete: jest.fn(),
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('only enables the final button once DELETE is typed', async () => {
    expect(isDeleteConfirmed('delete')).toBe(false);
    expect(isDeleteConfirmed(' DELETE ')).toBe(true);

    const onDelete = jest.fn();
    const { rerender } = await renderScreen(<DeleteAccountScreen {...baseProps({ onDelete })} />);
    expect(screen.getByText(/handed to the member who joined first/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('delete-account-submit'));
    expect(onDelete).not.toHaveBeenCalled();

    await rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <DeleteAccountScreen {...baseProps({ confirmation: 'DELETE', canDelete: true, onDelete })} />
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByTestId('delete-account-submit'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('is opened from Profile', async () => {
    const onDeleteAccount = jest.fn();
    await renderScreen(<ProfileScreen onSignOut={jest.fn()} signingOut={false} errorMessage={null} onDeleteAccount={onDeleteAccount} />);
    await fireEvent.press(screen.getByTestId('profile-delete-account'));
    expect(onDeleteAccount).toHaveBeenCalledTimes(1);
  });
});

describe('trip owner removing someone else’s expense', () => {
  it('opens read-only with delete only', async () => {
    const onDelete = jest.fn();
    await renderScreen(
      <ExpenseFormScreen
        mode="view"
        destination="Switzerland"
        currency="INR"
        amount="1500"
        onAmountChange={jest.fn()}
        description="Lunch"
        onDescriptionChange={jest.fn()}
        spentOn="2026-06-10"
        onSpentOnChange={jest.fn()}
        fieldErrors={null}
        errorMessage={null}
        submitting={false}
        onSubmit={jest.fn()}
        onBack={jest.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByText('Added by another traveller. As the Trail Captain, you can delete it.')).toBeTruthy();
    expect(screen.queryByTestId('expense-form-submit')).toBeNull();
    expect(screen.getByTestId('expense-form-amount').props.editable).toBe(false);
    await fireEvent.press(screen.getByTestId('expense-form-delete'));
    await fireEvent.press(screen.getByTestId('expense-form-delete-confirm'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
