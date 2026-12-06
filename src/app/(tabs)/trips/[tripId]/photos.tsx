import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { addAlbum, albumProvider, deleteAlbum, fetchAlbumsData, validateAlbumTitle, validateAlbumUrl } from '@/data/albums';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { AlbumsScreen } from '@/features/photos/AlbumsScreen';
import { formatShortDate } from '@/lib/dateFormat';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

const LOCALE = 'en-IN';

/** A trip's shared photo albums: add a link, open it, remove your own (the trip's owner can remove any). */
export default function PhotosRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const load = useCallback(() => fetchAlbumsData(getSupabaseClient(), tripId), [tripId]);
  const { state, retry, update } = useFocusLoad(tripId ? load : null, "Couldn't load this trip's photos. Please try again.", useCacheKey(`trip:${tripId}:photos`));

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Trip photos" testID="photos-loading" />;
  if (state.status === 'error') return <ErrorScreen title="Trip photos" message={state.message} actionLabel="Try again" onAction={retry} testID="photos-load-error" />;
  const { trip, albums } = state.data;

  async function onAdd() {
    if (saving) return;
    const nextUrlError = validateAlbumUrl(url);
    const nextTitleError = validateAlbumTitle(title);
    setUrlError(nextUrlError);
    setTitleError(nextTitleError);
    setErrorMessage(null);
    if (nextUrlError || nextTitleError) return;
    setSaving(true);
    try {
      const album = await addAlbum(getSupabaseClient(), trip.id, title, url);
      update((data) => ({ ...data, albums: [album, ...data.albums] }));
      setUrl('');
      setTitle('');
    } catch (e) {
      console.warn('Failed to add album:', e);
      setErrorMessage("Couldn't add that album. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function onOpen(id: string) {
    const album = albums.find((a) => a.id === id);
    if (!album) return;
    // Only open links that still pass the check, whatever is stored.
    if (!albumProvider(album.url)) {
      setErrorMessage("That link can't be opened.");
      return;
    }
    try {
      if (Platform.OS === 'web') window.open(album.url, '_blank', 'noopener,noreferrer');
      else await Linking.openURL(album.url).catch(() => WebBrowser.openBrowserAsync(album.url));
    } catch (e) {
      console.warn('Failed to open album:', e);
      setErrorMessage("Couldn't open that album. Please try again.");
    }
  }

  async function onDelete(id: string) {
    if (busyIds.has(id)) return;
    setErrorMessage(null);
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await deleteAlbum(getSupabaseClient(), id);
      update((data) => ({ ...data, albums: data.albums.filter((a) => a.id !== id) }));
    } catch (e) {
      console.warn('Failed to remove album:', e);
      setErrorMessage("Couldn't remove that album. Please try again.");
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  return (
    <AlbumsScreen
      destination={trip.destination}
      albums={albums.map((a) => ({
        id: a.id,
        title: a.title,
        details: `${a.host} · ${formatShortDate(localIsoDate(new Date(a.createdAt)), LOCALE)}`,
        canDelete: a.addedBy === userId || trip.ownerId === userId,
      }))}
      url={url}
      title={title}
      urlError={urlError}
      titleError={titleError}
      saving={saving}
      busyIds={busyIds}
      errorMessage={errorMessage}
      onUrlChange={(v) => (setUrl(v), setUrlError(null))}
      onTitleChange={(v) => (setTitle(v), setTitleError(null))}
      onAdd={onAdd}
      onOpen={onOpen}
      onDelete={onDelete}
      onBack={onBack}
    />
  );
}
