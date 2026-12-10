import * as DocumentPicker from 'expo-document-picker';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { describeFile, titleFromFileName, validateDocumentTitle, validatePickedFile, ALLOWED_DOCUMENT_TYPES } from '@/data/documents';
import { fetchMyDocuments } from '@/data/myDocuments';
import {
  acceptHealthNotice,
  addPersonalDocumentToTrip,
  deletePersonalDocument,
  fetchHealthNoticeAccepted,
  fetchPersonalDocuments,
  getPersonalDocumentLink,
  uploadPersonalDocument,
  type PersonalCategory,
} from '@/data/personalDocuments';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { MyDocumentsScreen } from '@/features/profile/MyDocumentsScreen';
import { formatShortDate } from '@/lib/dateFormat';
import { loadCardDetails, saveCardDetails } from '@/lib/emergencyCardStore';
import { listSavedFiles, offlineFilesSupported, removeSavedFile, saveFileOffline, type SavedFiles } from '@/lib/offlineFiles';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { summariseHealth } from '@/data/personalDocuments';
import { localIsoDate } from '@/lib/tripStatus';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

type Pending = { asset: DocumentPicker.DocumentPickerAsset & { mimeType: string; size: number }; title: string; titleError: string | null; category: PersonalCategory };

/** Outside the tabs so it opens from Profile; reloads each time it's shown so ticks made on a trip are up to date. */
export default function MyDocumentsRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  // Opened from Emergency info: the document being added is a Health one.
  const { add } = useLocalSearchParams<{ add?: string }>();
  const locale = Intl.DateTimeFormat().resolvedOptions().locale;
  const load = useCallback(
    async () => {
      const [trips, general] = await Promise.all([fetchMyDocuments(getSupabaseClient(), userId!, locale), fetchPersonalDocuments(getSupabaseClient())]);
      return { trips, general };
    },
    [userId, locale],
  );
  const { state, retry, update } = useFocusLoad(userId ? load : null, "Couldn't load your documents. Please try again.", useCacheKey(`my-documents-v2`));

  const [pending, setPending] = useState<Pending | null>(null);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeAccepted, setNoticeAccepted] = useState<boolean | null>(null);
  const [saved, setSaved] = useState<SavedFiles>({});
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchHealthNoticeAccepted(getSupabaseClient(), userId)
      .then((accepted) => !cancelled && setNoticeAccepted(accepted))
      // If this can't be read, ask again rather than skip the notice.
      .catch(() => !cancelled && setNoticeAccepted(false));
    if (offlineFilesSupported) {
      listSavedFiles(userId).then((files) => {
        if (!cancelled) setSaved(files);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (state.status === 'loading') return <LoadingScreen title="My documents" testID="my-documents-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="My documents" message={state.message} actionLabel="Try again" onAction={retry} testID="my-documents-load-error" />;
  }
  const { trips, general } = state.data;
  // Older saved copies of this screen's data held only the trips.
  const documents = general ?? [];

  const setBusy = (id: string, busy: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  const reset = () => {
    setErrorMessage(null);
    setNotice(null);
  };

  async function onPick() {
    if (picking) return;
    reset();
    setPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: [...ALLOWED_DOCUMENT_TYPES], copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const error = validatePickedFile({ name: asset.name, mimeType: asset.mimeType ?? null, sizeBytes: asset.size ?? null });
      if (error) {
        setErrorMessage(error);
        return;
      }
      setPending({ asset: asset as Pending['asset'], title: titleFromFileName(asset.name), titleError: null, category: add === 'health' ? 'health' : 'identity' });
    } catch (e) {
      console.warn('Failed to pick a document:', e);
      setErrorMessage("Couldn't open your files. Please try again.");
    } finally {
      setPicking(false);
    }
  }

  async function onUpload() {
    if (!pending || uploading || !userId) return;
    const titleError = validateDocumentTitle(pending.title);
    if (titleError) {
      setPending({ ...pending, titleError });
      return;
    }
    setUploading(true);
    reset();
    try {
      const { asset } = pending;
      let body: Blob | ArrayBuffer;
      if (asset.file) body = asset.file;
      else body = await (await fetch(asset.uri)).arrayBuffer();
      const doc = await uploadPersonalDocument(getSupabaseClient(), userId, pending.title, pending.category, { name: asset.name, mimeType: asset.mimeType, sizeBytes: asset.size }, body);
      update((data) => ({ ...data, general: [doc, ...(data.general ?? [])] }));
      setPending(null);
      if (doc.category === 'health') await afterHealthUpload(doc, [doc, ...documents]);
    } catch (e) {
      console.warn('Failed to upload a general document:', e);
      setErrorMessage("Couldn't upload that file. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  /** A health document is for emergencies, so keep it on the phone (no signal needed) and on the card's offline list. */
  async function afterHealthUpload(doc: (typeof documents)[number], all: typeof documents) {
    if (!userId) return;
    try {
      const card = await loadCardDetails(userId);
      if (card) await saveCardDetails(userId, { ...card, health: summariseHealth(all) });
    } catch (e) {
      console.warn('Failed to update the emergency card copy:', e);
    }
    if (!offlineFilesSupported) return;
    try {
      setSaved(await saveFileOffline(userId, doc, await getPersonalDocumentLink(getSupabaseClient(), doc.storagePath)));
      setNotice('Saved on this phone too, so it opens with no signal.');
    } catch (e) {
      console.warn('Failed to save a health document on the phone:', e);
      setNotice('Added. Tap Save on phone so it opens with no signal.');
    }
  }

  async function onAcceptNotice() {
    if (uploading) return;
    setUploading(true);
    try {
      await acceptHealthNotice(getSupabaseClient());
      setNoticeAccepted(true);
    } catch (e) {
      console.warn('Failed to record the health notice:', e);
      setErrorMessage("Couldn't save that. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function onToggleOffline(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || !userId || busyIds.has(id)) return;
    reset();
    setBusy(id, true);
    try {
      if (saved[id]) setSaved(await removeSavedFile(userId, id));
      else setSaved(await saveFileOffline(userId, doc, await getPersonalDocumentLink(getSupabaseClient(), doc.storagePath)));
    } catch (e) {
      console.warn('Failed to change the saved copy:', e);
      setErrorMessage(saved[id] ? "Couldn't remove it from the phone." : "Couldn't save that on the phone. Check your connection and try again.");
    } finally {
      setBusy(id, false);
    }
  }

  async function onOpen(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || busyIds.has(id)) return;
    reset();
    // Browsers block tabs opened after a network wait, so on web open it now and point it at the file once the link is ready.
    const webTab = Platform.OS === 'web' ? window.open('', '_blank') : null;
    setBusy(id, true);
    try {
      const url = await getPersonalDocumentLink(getSupabaseClient(), doc.storagePath);
      if (webTab) webTab.location.href = url;
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      console.warn('Failed to open a general document:', e);
      webTab?.close();
      setErrorMessage("Couldn't open that document. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  async function onDelete(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || busyIds.has(id)) return;
    reset();
    setBusy(id, true);
    try {
      await deletePersonalDocument(getSupabaseClient(), doc);
      if (userId && saved[id]) setSaved(await removeSavedFile(userId, id));
      update((data) => ({ ...data, general: (data.general ?? []).filter((d) => d.id !== id) }));
      if (userId && doc.category === 'health') {
        const card = await loadCardDetails(userId);
        if (card) await saveCardDetails(userId, { ...card, health: summariseHealth(documents.filter((d) => d.id !== id)) });
      }
    } catch (e) {
      console.warn('Failed to delete a general document:', e);
      setErrorMessage("Couldn't delete that document. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  async function onAddToTrip(id: string, tripId: string) {
    const doc = documents.find((d) => d.id === id);
    const trip = trips.find((t) => t.tripId === tripId);
    if (!doc || !trip || busyIds.has(id)) return;
    reset();
    setBusy(id, true);
    try {
      await addPersonalDocumentToTrip(getSupabaseClient(), doc, tripId);
      setNotice(`Added to ${trip.destination}. It's private to you until you share it there.`);
      update((data) => ({ ...data, trips: data.trips.map((t) => (t.tripId === tripId ? { ...t, files: t.files + 1 } : t)) }));
    } catch (e) {
      console.warn('Failed to add a general document to a trip:', e);
      setErrorMessage(`Couldn't add that to ${trip.destination}. Check your connection and try again.`);
    } finally {
      setBusy(id, false);
    }
  }

  return (
    <MyDocumentsScreen
      trips={trips}
      onOpenTrip={(tripId) => router.push({ pathname: '/trips/[tripId]/documents', params: { tripId } })}
      general={{
        documents: documents.map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          details: `${describeFile(d.mimeType, d.sizeBytes)} · ${formatShortDate(localIsoDate(new Date(d.createdAt)), locale)}`,
        })),
        pending: pending
          ? { fileName: pending.asset.name, details: describeFile(pending.asset.mimeType, pending.asset.size), title: pending.title, titleError: pending.titleError, category: pending.category }
          : null,
        picking,
        uploading,
        busyIds,
        notice,
        errorMessage,
        trips,
        onPick,
        onPendingTitleChange: (title) => setPending((prev) => (prev ? { ...prev, title, titleError: null } : prev)),
        onPendingCategoryChange: (category) => setPending((prev) => (prev ? { ...prev, category } : prev)),
        onUpload,
        onCancelUpload: () => setPending(null),
        onOpen,
        onDelete,
        onAddToTrip,
        healthNoticeAccepted: noticeAccepted === true,
        onAcceptHealthNotice: onAcceptNotice,
        offline: offlineFilesSupported ? { savedIds: new Set(Object.keys(saved)), onToggle: onToggleOffline } : undefined,
      }}
      onBack={back}
    />
  );
}
