import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fetchProfile, saveProfile, validateDisplayName } from '@/data/profile';
import { fetchTravellers } from '@/data/travellers';
import { EditProfileContainer } from '@/features/profile/EditProfileContainer';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { initials } from '@/lib/initials';
import { preparePhoto } from '@/lib/preparePhoto';
import { getSupabaseClient } from '@/lib/supabase/client';
import { fakeSupabase } from '@/test-support/fakeSupabase';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('@/lib/preparePhoto', () => ({ preparePhoto: jest.fn() }));
jest.mock('@/lib/supabase/client', () => ({ getSupabaseClient: jest.fn() }));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const operations = (calls: { table: string; op: string }[]) => calls.map((c) => `${c.table}.${c.op}`);
const saved = { data: [{ id: 'me' }] };
const body = new ArrayBuffer(8);

describe('names', () => {
  it('needs 1 to 100 characters', () => {
    expect(validateDisplayName('   ')).toBe('Enter your name.');
    expect(validateDisplayName('x'.repeat(101))).toBe('Use 100 characters or fewer.');
    expect(validateDisplayName(` ${'x'.repeat(100)} `)).toBeNull();
  });

  it('makes initials from the first and last words', () => {
    expect(initials('asha rao')).toBe('AR');
    expect(initials('Asha Devi Rao')).toBe('AR');
    expect(initials('asha')).toBe('A');
    expect(initials('  ')).toBe('?');
  });
});

describe('profile data', () => {
  it('links the photo, and shows none if the link fails', async () => {
    const row = { data: { display_name: 'Asha', avatar_path: 'me/1.jpg' } };
    const ok = fakeSupabase({ 'profiles.select': [row], 'storage.signedUrl': [{ data: { signedUrl: 'https://x/1.jpg' } }] });
    await expect(fetchProfile(ok.client, 'me')).resolves.toEqual({ displayName: 'Asha', photoPath: 'me/1.jpg', photoUrl: 'https://x/1.jpg' });
    const broken = fakeSupabase({ 'profiles.select': [row], 'storage.signedUrl': [{ error: { message: 'no' } }] });
    await expect(fetchProfile(broken.client, 'me')).resolves.toMatchObject({ photoUrl: null });
  });

  it('saves a name alone without touching the photo', async () => {
    const { client, calls } = fakeSupabase({ 'profiles.update': [saved] });
    await saveProfile(client, 'me', { displayName: ' Asha ', photo: { kind: 'keep' }, previousPhotoPath: 'me/old.jpg' }, 0);
    expect(operations(calls)).toEqual(['profiles.update']);
    expect(calls[0].values).toEqual({ display_name: 'Asha', updated_at: '1970-01-01T00:00:00.000Z' });
  });

  it('uploads a new photo, saves it, then removes the old one', async () => {
    const { client, calls } = fakeSupabase({ 'profiles.update': [saved] });
    await saveProfile(client, 'me', { displayName: 'Asha', photo: { kind: 'new', body }, previousPhotoPath: 'me/old.jpg' }, 5, 'abc');
    expect(operations(calls)).toEqual(['storage:profile-photos.upload', 'profiles.update', 'storage:profile-photos.remove']);
    expect(calls[1].values).toMatchObject({ avatar_path: 'me/5-abc.jpg' });
    expect(calls[2].values).toEqual(['me/old.jpg']);
  });

  it('removes a photo', async () => {
    const { client, calls } = fakeSupabase({ 'profiles.update': [saved] });
    await saveProfile(client, 'me', { displayName: 'Asha', photo: { kind: 'remove' }, previousPhotoPath: 'me/old.jpg' });
    expect(calls[0].values).toMatchObject({ avatar_path: null });
    expect(calls[1].values).toEqual(['me/old.jpg']);
  });

  it.each([
    ['an error', { error: { message: 'refused' } }],
    ['no row back', { data: [] }],
  ])('treats %s as a failure: the new upload goes, the old photo stays', async (_name, response) => {
    const { client, calls } = fakeSupabase({ 'profiles.update': [response] });
    await expect(
      saveProfile(client, 'me', { displayName: 'Asha', photo: { kind: 'new', body }, previousPhotoPath: 'me/old.jpg' }, 5, 'abc'),
    ).rejects.toBeTruthy();
    expect(calls[2]).toMatchObject({ op: 'remove', values: ['me/5-abc.jpg'] });
    expect(calls).toHaveLength(3);
  });

  it('gives travellers a photo link only when they have a photo', async () => {
    const row = (user_id: string, avatar_path: string | null) => ({ user_id, display_name: user_id, is_owner: false, joined_at: '2026-06-01T10:00:00Z', avatar_path });
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: { destination: 'Dubai' } }],
      'rpc.list_trip_travellers': [{ data: [row('me', null), row('ben', 'ben/1.jpg')] }],
      'storage.signedUrl': [{ data: { signedUrl: 'https://x/ben.jpg' } }],
    });
    const data = await fetchTravellers(client, 't1', 'me', 'en-IN');
    expect(data.travellers.map((t) => t.photoUrl)).toEqual([null, 'https://x/ben.jpg']);
    expect(calls.filter((c) => c.op === 'signedUrl')).toHaveLength(1);
  });
});

describe('ProfileScreen', () => {
  it('shows who is signed in and opens editing', async () => {
    const onEditProfile = jest.fn();
    await renderScreen(
      <ProfileScreen profile={{ name: 'Asha Rao', email: 'asha@example.invalid', photoUrl: null }} onEditProfile={onEditProfile} onSignOut={jest.fn()} signingOut={false} errorMessage={null} />,
    );
    expect(screen.getByText('Asha Rao')).toBeTruthy();
    expect(screen.getByText('asha@example.invalid')).toBeTruthy();
    expect(screen.getByTestId('profile-avatar-initials', { includeHiddenElements: true })).toBeTruthy();
    await press('profile-edit');
    expect(onEditProfile).toHaveBeenCalled();
  });

  it('still lets you sign out when the profile can’t be loaded', async () => {
    const onSignOut = jest.fn();
    const onRetry = jest.fn();
    await renderScreen(<ProfileScreen profileError="Couldn't load your profile." onRetryProfile={onRetry} onSignOut={onSignOut} signingOut={false} errorMessage={null} />);
    await press('profile-retry');
    await press('profile-sign-out');
    expect(onRetry).toHaveBeenCalled();
    expect(onSignOut).toHaveBeenCalled();
  });
});

describe('editing the profile', () => {
  const profile = { displayName: 'Asha', photoPath: null, photoUrl: null };
  const pick = DocumentPicker.getDocumentAsync as jest.Mock;
  const prepare = preparePhoto as jest.Mock;

  function setup(queue: Parameters<typeof fakeSupabase>[0] = {}) {
    const fake = fakeSupabase(queue);
    (getSupabaseClient as jest.Mock).mockReturnValue(fake.client);
    const onDone = jest.fn();
    return { ...fake, onDone, ui: <EditProfileContainer userId="me" email="asha@example.invalid" profile={profile} onDone={onDone} /> };
  }

  beforeEach(() => {
    pick.mockReset().mockResolvedValue({ canceled: false, assets: [{ uri: 'file://picked.heic' }] });
    prepare.mockReset().mockResolvedValue({ uri: 'file://prepared.jpg', body });
  });

  it('uploads nothing until Save', async () => {
    const { ui, calls, onDone } = setup({ 'profiles.update': [saved] });
    await renderScreen(ui);
    await press('edit-profile-choose-photo');
    await waitFor(() => expect(screen.getByTestId('edit-profile-avatar-photo')).toBeTruthy());
    expect(prepare).toHaveBeenCalledWith('file://picked.heic');
    expect(calls).toHaveLength(0);
    await press('edit-profile-save');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(operations(calls)).toEqual(['storage:profile-photos.upload', 'profiles.update']);
  });

  it('refuses an empty name', async () => {
    const { ui, calls } = setup();
    await renderScreen(ui);
    await fireEvent.changeText(screen.getByTestId('edit-profile-name'), '  ');
    await press('edit-profile-save');
    expect(screen.getByText('Enter your name.')).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it('says so when a picture can’t be used, or saving fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    prepare.mockRejectedValue(new Error('unreadable'));
    const { ui, onDone } = setup({ 'profiles.update': [{ error: { message: 'down' } }] });
    await renderScreen(ui);
    await press('edit-profile-choose-photo');
    await waitFor(() => expect(screen.getByText("Couldn't use that picture. Please try another.")).toBeTruthy());
    await press('edit-profile-save');
    await waitFor(() => expect(screen.getByText("Couldn't save your profile. Please try again.")).toBeTruthy());
    expect(onDone).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
