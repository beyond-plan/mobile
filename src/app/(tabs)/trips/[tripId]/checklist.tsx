import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  addChecklistItem,
  deleteChecklistItem,
  fetchChecklistData,
  nextPosition,
  setChecklistItemDone,
  validateChecklistLabel,
} from '@/data/checklist';
import { enqueue, withPendingChecklist } from '@/lib/outbox';
import { isConnectionError } from '@/lib/offlineCache';
import { usePendingChanges } from '@/lib/outboxStatus';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { ChecklistScreen } from '@/features/checklist/ChecklistScreen';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

/** A trip's checklist. Ticks and removals show immediately and are rolled back if saving fails. */
export default function ChecklistRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useAuth().session?.user.id ?? null;
  const waiting = usePendingChanges();
  const load = useCallback(() => fetchChecklistData(getSupabaseClient(), tripId), [tripId]);
  const { state, retry, update } = useFocusLoad(tripId ? load : null, "Couldn't load this checklist. Please try again.", useCacheKey(`trip:${tripId}:checklist`));

  const [newLabel, setNewLabel] = useState('');
  const [newLabelError, setNewLabelError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Trip checklist" testID="checklist-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Trip checklist" message={state.message} actionLabel="Try again" onAction={retry} testID="checklist-load-error" />;
  }
  const { trip } = state.data;
  // Ticks made offline show straight away, before they are sent.
  const items = withPendingChecklist(state.data.items, waiting);

  const setBusy = (id: string, busy: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  const setDone = (id: string, done: boolean) =>
    update((data) => ({ ...data, items: data.items.map((i) => (i.id === id ? { ...i, done } : i)) }));

  async function onAdd() {
    if (adding) return;
    const error = validateChecklistLabel(newLabel);
    setNewLabelError(error);
    if (error) return;
    setAdding(true);
    setErrorMessage(null);
    try {
      const item = await addChecklistItem(getSupabaseClient(), trip.id, newLabel, nextPosition(items));
      update((data) => ({ ...data, items: [...data.items, item] }));
      setNewLabel('');
    } catch (e) {
      console.warn('Failed to add checklist item:', e);
      setErrorMessage("Couldn't add that item. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  async function onToggle(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item || busyIds.has(id)) return;
    const done = !item.done;
    setErrorMessage(null);
    setBusy(id, true);
    setDone(id, done);
    try {
      await setChecklistItemDone(getSupabaseClient(), id, done);
    } catch (e) {
      if (userId && isConnectionError(e)) {
        // No connection: keep the tick and send it later.
        await enqueue(userId, { type: 'checklist.done', itemId: id, done });
      } else {
        console.warn('Failed to update checklist item:', e);
        setDone(id, !done);
        setErrorMessage("Couldn't save that change. Please try again.");
      }
    } finally {
      setBusy(id, false);
    }
  }

  async function onRemove(id: string) {
    if (busyIds.has(id)) return;
    setErrorMessage(null);
    setBusy(id, true);
    try {
      await deleteChecklistItem(getSupabaseClient(), id);
      update((data) => ({ ...data, items: data.items.filter((i) => i.id !== id) }));
    } catch (e) {
      console.warn('Failed to remove checklist item:', e);
      setErrorMessage("Couldn't remove that item. Please try again.");
    } finally {
      setBusy(id, false);
    }
  }

  return (
    <ChecklistScreen
      destination={trip.destination}
      items={items}
      busyIds={busyIds}
      newLabel={newLabel}
      onNewLabelChange={setNewLabel}
      newLabelError={newLabelError}
      adding={adding}
      onAdd={onAdd}
      onToggle={onToggle}
      onRemove={onRemove}
      errorMessage={errorMessage}
      onBack={onBack}
    />
  );
}
