import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import {
  ALLOWED_DOCUMENT_TYPES,
  deleteDocument,
  describeFile,
  getDocumentLink,
  setDocumentShared,
  titleFromFileName,
  uploadDocument,
  validateDocumentTitle,
  validatePickedFile,
} from '@/data/documents';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { isConnectionError } from '@/lib/offlineCache';
import { enqueue, withPendingTicks } from '@/lib/outbox';
import { usePendingChanges } from '@/lib/outboxStatus';
import { buildReadinessView, fetchDocumentsPageData, setReady } from '@/data/readiness';
import { buildEntryCard } from '@/data/visaHints';
import { useAppSettings } from '@/lib/appSettingsStore';
import { formatShortDate } from '@/lib/dateFormat';
import { listSavedFiles, offlineFilesSupported, openSavedFile, removeSavedFile, saveFileOffline, type SavedFiles } from '@/lib/offlineFiles';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

type Pending = {
  asset: DocumentPicker.DocumentPickerAsset & { mimeType: string; size: number };
  title: string;
  titleError: string | null;
};

/** A trip's documents: upload (PDFs and photos), open via a short-lived link, delete your own. */
export default function DocumentsRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const load = useCallback(() => fetchDocumentsPageData(getSupabaseClient(), tripId, userId ?? '', LOCALE), [tripId, userId]);
  const waiting = usePendingChanges();
  const { visaHintsEnabled } = useAppSettings();
  const { state, retry, update } = useFocusLoad(tripId && userId ? load : null, "Couldn't load this trip's documents. Please try again.", useCacheKey(`trip:${tripId}:documents`));

  const [pending, setPending] = useState<Pending | null>(null);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [readyBusyKeys, setReadyBusyKeys] = useState<ReadonlySet<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedFiles>({});
  useEffect(() => {
    if (!userId || !offlineFilesSupported) return;
    let cancelled = false;
    listSavedFiles(userId).then((files) => {
      if (!cancelled) setSaved(files);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Trip documents" testID="documents-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Trip documents" message={state.message} actionLabel="Try again" onAction={retry} testID="documents-load-error" />;
  }
  const { documents: source, travellers } = state.data;
  // Ticks made offline show straight away, before they are sent.
  const ticks = withPendingTicks(state.data.ticks, tripId, userId ?? '', waiting);
  const { trip, documents } = source;
  const readiness = buildReadinessView(trip.destination, travellers, ticks);
  const entry = buildEntryCard({
    enabled: visaHintsEnabled,
    passportCountry: state.data.passport?.country ?? null,
    passportExpiresOn: state.data.passport?.expiresOn || null,
    destination: trip.destination,
    startDate: trip.startDate ?? null,
    endDate: trip.endDate ?? null,
    today: localIsoDate(),
    locale: LOCALE,
  });
  const entrySource = entry?.sourceUrl ?? null;

  const setBusy = (id: string, busy: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  async function onPick() {
    if (picking) return;
    setErrorMessage(null);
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
      setPending({ asset: asset as Pending['asset'], title: titleFromFileName(asset.name), titleError: null });
    } catch (e) {
      console.warn('Failed to pick a document:', e);
      setErrorMessage("Couldn't open your files. Please try again.");
    } finally {
      setPicking(false);
    }
  }

  async function onUpload() {
    if (!pending || uploading) return;
    const titleError = validateDocumentTitle(pending.title);
    if (titleError) {
      setPending({ ...pending, titleError });
      return;
    }
    setUploading(true);
    setErrorMessage(null);
    try {
      const { asset } = pending;
      // Web gives a File directly; on native, read the picked file's contents.
      let body: Blob | ArrayBuffer;
      if (asset.file) body = asset.file;
      else body = await (await fetch(asset.uri)).arrayBuffer();
      const doc = await uploadDocument(getSupabaseClient(), trip.id, pending.title, { name: asset.name, mimeType: asset.mimeType, sizeBytes: asset.size }, body);
      update((data) => ({ ...data, documents: { ...data.documents, documents: [doc, ...data.documents.documents] } }));
      setPending(null);
    } catch (e) {
      console.warn('Failed to upload document:', e);
      setErrorMessage("Couldn't upload that file. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function onOpen(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || busyIds.has(id)) return;
    setErrorMessage(null);
    // A copy saved on the phone opens at once, with or without signal.
    const copy = saved[id];
    if (copy) {
      setBusy(id, true);
      try {
        await openSavedFile(copy);
      } catch (e) {
        console.warn('Failed to open a saved document:', e);
        setErrorMessage("Couldn't open the saved copy. Try removing it from the phone and saving it again.");
      } finally {
        setBusy(id, false);
      }
      return;
    }
    // Browsers block tabs opened after a network wait, so on web open it now and point it at the file once the link is ready.
    const webTab = Platform.OS === 'web' ? window.open('', '_blank') : null;
    setBusy(id, true);
    try {
      const url = await getDocumentLink(getSupabaseClient(), doc.storagePath);
      if (webTab) webTab.location.href = url;
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      console.warn('Failed to open document:', e);
      webTab?.close();
      setErrorMessage("Couldn't open that document. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  /** Keeps a file on the phone (or takes it off) so it opens with no signal. */
  async function onToggleOffline(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || !userId || busyIds.has(id)) return;
    setErrorMessage(null);
    setBusy(id, true);
    try {
      if (saved[id]) setSaved(await removeSavedFile(userId, id));
      else setSaved(await saveFileOffline(userId, doc, await getDocumentLink(getSupabaseClient(), doc.storagePath)));
    } catch (e) {
      console.warn('Failed to change the saved copy:', e);
      setErrorMessage(saved[id] ? "Couldn't remove it from the phone." : "Couldn't save that on the phone. Check your connection and try again.");
    } finally {
      setBusy(id, false);
    }
  }

  async function onToggleShare(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || busyIds.has(id)) return;
    setErrorMessage(null);
    setBusy(id, true);
    try {
      await setDocumentShared(getSupabaseClient(), id, !doc.shared);
      update((data) => ({
        ...data,
        documents: { ...data.documents, documents: data.documents.documents.map((d) => (d.id === id ? { ...d, shared: !doc.shared } : d)) },
      }));
    } catch (e) {
      console.warn('Failed to change sharing:', e);
      setErrorMessage("Couldn't change sharing. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  /** Ticks or unticks one of your own items; the tick shows at once and goes back if saving fails. */
  async function onToggleReady(itemKey: string) {
    if (!userId || readyBusyKeys.has(itemKey)) return;
    const ready = !ticks.some((t) => t.userId === userId && t.itemKey === itemKey);
    const apply = (on: boolean) =>
      update((data) => ({
        ...data,
        ticks: on
          ? [...data.ticks, { userId, itemKey }]
          : data.ticks.filter((t) => !(t.userId === userId && t.itemKey === itemKey)),
      }));
    setErrorMessage(null);
    setReadyBusyKeys((prev) => new Set(prev).add(itemKey));
    apply(ready);
    try {
      await setReady(getSupabaseClient(), trip.id, userId, itemKey, ready);
    } catch (e) {
      if (isConnectionError(e)) {
        // No connection: keep the tick and send it later.
        await enqueue(userId, { type: 'ready.set', tripId: trip.id, itemKey, ready });
      } else {
        console.warn('Failed to save a ready tick:', e);
        apply(!ready);
        setErrorMessage("Couldn't save that. Please try again.");
      }
    } finally {
      setReadyBusyKeys((prev) => {
        const next = new Set(prev);
        next.delete(itemKey);
        return next;
      });
    }
  }

  async function onOpenSource() {
    const url = readiness.source.url;
    if (!url) return;
    try {
      if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer');
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      console.warn('Failed to open the official site:', e);
      setErrorMessage("Couldn't open that site. Please try again.");
    }
  }

  async function onOpenEntrySource() {
    if (!entrySource) return;
    try {
      if (Platform.OS === 'web') window.open(entrySource, '_blank', 'noopener,noreferrer');
      else await WebBrowser.openBrowserAsync(entrySource);
    } catch (e) {
      console.warn('Failed to open the official site:', e);
      setErrorMessage("Couldn't open that site. Please try again.");
    }
  }

  async function onDelete(id: string) {
    const doc = documents.find((d) => d.id === id);
    if (!doc || busyIds.has(id)) return;
    setErrorMessage(null);
    setBusy(id, true);
    try {
      await deleteDocument(getSupabaseClient(), doc);
      if (userId && saved[id]) setSaved(await removeSavedFile(userId, id));
      update((data) => ({ ...data, documents: { ...data.documents, documents: data.documents.documents.filter((d) => d.id !== id) } }));
    } catch (e) {
      console.warn('Failed to delete document:', e);
      setErrorMessage("Couldn't delete that document. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  return (
    <DocumentsScreen
      destination={trip.destination}
      readiness={readiness}
      readyBusyKeys={readyBusyKeys}
      onToggleReady={onToggleReady}
      onOpenSource={onOpenSource}
      entry={entry}
      onEditPassport={() => router.push('/passport')}
      onOpenEntrySource={onOpenEntrySource}
      documents={documents.map((d) => ({
        id: d.id,
        title: d.title,
        details: `${describeFile(d.mimeType, d.sizeBytes)} · ${formatShortDate(localIsoDate(new Date(d.createdAt)), LOCALE)}`,
        // The uploader, or the trip's owner (who can remove anything on their trip).
        canDelete: d.uploadedBy === userId || trip.ownerId === userId,
        shared: d.shared,
        canShare: d.uploadedBy === userId,
      }))}
      pending={
        pending
          ? {
              fileName: pending.asset.name,
              details: describeFile(pending.asset.mimeType, pending.asset.size),
              title: pending.title,
              titleError: pending.titleError,
            }
          : null
      }
      picking={picking}
      uploading={uploading}
      busyIds={busyIds}
      errorMessage={errorMessage}
      onPick={onPick}
      onPendingTitleChange={(title) => setPending((prev) => (prev ? { ...prev, title, titleError: null } : prev))}
      onUpload={onUpload}
      onCancelUpload={() => setPending(null)}
      onOpen={onOpen}
      onDelete={onDelete}
      onToggleShare={onToggleShare}
      offline={offlineFilesSupported ? { savedIds: new Set(Object.keys(saved)), onToggle: onToggleOffline } : undefined}
      onBack={onBack}
    />
  );
}
