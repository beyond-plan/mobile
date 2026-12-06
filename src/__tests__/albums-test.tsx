import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { addAlbum, albumProvider, deleteAlbum, fetchAlbumsData, validateAlbumTitle, validateAlbumUrl } from '@/data/albums';
import { AlbumsScreen, type AlbumsScreenProps } from '@/features/photos/AlbumsScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const ROW = { id: 'al1', trip_id: 'trip-1', url: 'https://photos.app.goo.gl/abc', title: 'Day 1', added_by: 'user-1', created_at: '2026-06-01T10:00:00Z' };

describe('album links', () => {
  it('recognises the supported photo services over https only', () => {
    expect(albumProvider('https://photos.app.goo.gl/abc')).toBe('Google Photos');
    expect(albumProvider('https://www.icloud.com/sharedalbum/#B0x')).toBe('iCloud');
    expect(albumProvider('https://share.icloud.com/photos/x')).toBe('iCloud');
    expect(albumProvider('https://www.dropbox.com/sh/abc')).toBe('Dropbox');
    expect(albumProvider('https://1drv.ms/a/s!x')).toBe('OneDrive');
    expect(albumProvider('https://drive.google.com/drive/folders/x')).toBe('Google Drive');
    expect(albumProvider('http://photos.app.goo.gl/abc')).toBeNull();
    expect(albumProvider('https://evil.example/photos.app.goo.gl')).toBeNull();
    expect(albumProvider('https://photos.app.goo.gl.evil.example/x')).toBeNull();
    expect(albumProvider('javascript:alert(1)')).toBeNull();
    expect(albumProvider('not a link')).toBeNull();
    expect(albumProvider(`https://photos.app.goo.gl/${'x'.repeat(500)}`)).toBeNull();
  });

  it('asks for a link and a name', () => {
    expect(validateAlbumUrl(' ')).toBe('Paste the album link.');
    expect(validateAlbumUrl('https://evil.example')).toMatch(/shared album link/);
    expect(validateAlbumUrl(' https://photos.app.goo.gl/abc ')).toBeNull();
    expect(validateAlbumTitle(' ')).toBe('Enter a name for this album.');
    expect(validateAlbumTitle('x'.repeat(61))).toBe('Use 60 characters or fewer.');
    expect(validateAlbumTitle('Day 1')).toBeNull();
  });

  it('loads the trip and its albums, newest first', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: { id: 'trip-1', destination: 'Goa', owner_id: 'owner-1' } }],
      'trip_albums.select': [{ data: [ROW] }],
    });
    const data = await fetchAlbumsData(client, 'trip-1');
    expect(data.trip).toEqual({ id: 'trip-1', destination: 'Goa', ownerId: 'owner-1' });
    expect(data.albums).toEqual([{ id: 'al1', title: 'Day 1', url: ROW.url, host: 'Google Photos', addedBy: 'user-1', createdAt: ROW.created_at }]);
    expect(calls.find((c) => c.table === 'trip_albums')?.filters).toEqual([['eq', 'trip_id', 'trip-1']]);
  });

  it('adds a trimmed album and deletes by id', async () => {
    const add = fakeSupabase({ 'trip_albums.insert': [{ data: ROW }] });
    const album = await addAlbum(add.client, 'trip-1', ' Day 1 ', ' https://photos.app.goo.gl/abc ');
    expect(add.calls[0].values).toEqual({ trip_id: 'trip-1', title: 'Day 1', url: 'https://photos.app.goo.gl/abc' });
    expect(album.id).toBe('al1');

    const del = fakeSupabase({});
    await deleteAlbum(del.client, 'al1');
    expect(del.calls[0]).toMatchObject({ table: 'trip_albums', op: 'delete', filters: [['eq', 'id', 'al1']] });

    const failing = fakeSupabase({ 'trip_albums.delete': [{ error: { message: 'denied' } }] });
    await expect(deleteAlbum(failing.client, 'al1')).rejects.toEqual({ message: 'denied' });
  });
});

describe('AlbumsScreen', () => {
  const props = (o: Partial<AlbumsScreenProps> = {}): AlbumsScreenProps => ({
    destination: 'Goa',
    albums: [
      { id: 'mine', title: 'Day 1', details: 'Google Photos · Jun 1', canDelete: true },
      { id: 'theirs', title: 'Beach', details: 'iCloud · Jun 2', canDelete: false },
    ],
    url: '', title: '', urlError: null, titleError: null, saving: false, busyIds: new Set(), errorMessage: null,
    onUrlChange: jest.fn(), onTitleChange: jest.fn(), onAdd: jest.fn(), onOpen: jest.fn(), onDelete: jest.fn(), onBack: jest.fn(), ...o,
  });

  it('lists albums, opens one, and offers removal only where allowed', async () => {
    const onOpen = jest.fn();
    await renderScreen(<AlbumsScreen {...props({ onOpen })} />);
    await fireEvent.press(screen.getByTestId('photos-item-theirs'));
    expect(onOpen).toHaveBeenCalledWith('theirs');
    expect(screen.getByTestId('photos-delete-mine')).toBeTruthy();
    expect(screen.queryByTestId('photos-delete-theirs')).toBeNull();
  });

  it('removes only on a second tap', async () => {
    const onDelete = jest.fn();
    await renderScreen(<AlbumsScreen {...props({ onDelete })} />);
    await fireEvent.press(screen.getByTestId('photos-delete-mine'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('photos-delete-mine'));
    expect(onDelete).toHaveBeenCalledWith('mine');
  });

  it('shows the form, errors and an empty state', async () => {
    const onAdd = jest.fn();
    await renderScreen(<AlbumsScreen {...props({ albums: [], urlError: 'Paste the album link.', errorMessage: 'Nope', onAdd })} />);
    expect(screen.getByText('Paste the album link.')).toBeTruthy();
    expect(screen.getByTestId('photos-error')).toBeTruthy();
    expect(screen.getByTestId('photos-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('photos-add'));
    expect(onAdd).toHaveBeenCalled();
  });
});
