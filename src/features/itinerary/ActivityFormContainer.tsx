import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  addActivity,
  deleteActivity,
  setActivityChoice,
  fetchActivityFormData,
  updateActivity,
  validateActivityInput,
  type ActivityFieldErrors,
  type ActivityFormSource,
  type ActivityInput,
} from '@/data/itinerary';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { formatDateRange } from '@/lib/dateFormat';
import { getSupabaseClient } from '@/lib/supabase/client';

import { ActivityFormScreen } from './ActivityFormScreen';
import type { ActivityKind } from './ItineraryScreen';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

type Props = {
  tripId: string;
  /** Null when adding. */
  activityId: string | null;
  /** Add mode: preselected type and date (e.g. from Add Flight, or the Itinerary's selected day). */
  initialKind?: ActivityKind;
  initialDate?: string;
  /** Add mode: a name to start with (e.g. a poll's winner). */
  initialTitle?: string;
  /** Called after a successful save or delete. */
  onDone: () => void;
};

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; source: ActivityFormSource };

/**
 * Loads once on mount (not on focus), so a background refresh can never overwrite what the user is
 * typing.
 */
export function ActivityFormContainer({ tripId, activityId, initialKind, initialDate, initialTitle, onDone }: Props) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const userId = useAuth().session?.user.id;
  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  useEffect(() => {
    let cancelled = false;
    fetchActivityFormData(getSupabaseClient(), tripId, activityId, userId)
      .then((source) => {
        if (!cancelled) setState({ status: 'ready', source });
      })
      .catch((error) => {
        console.warn('Failed to load activity form:', error);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, activityId, userId]);

  const title = activityId ? 'Edit activity' : 'Add an activity';
  if (state.status === 'loading') return <LoadingScreen title={title} testID="activity-form-loading" />;
  if (state.status === 'error') {
    return (
      <ErrorScreen
        title={title}
        message={activityId ? "Couldn't load this activity." : "Couldn't load this trip."}
        actionLabel="Back"
        onAction={onBack}
        testID="activity-form-load-error"
      />
    );
  }
  return <ActivityForm source={state.source} initialKind={initialKind} initialDate={initialDate} initialTitle={initialTitle} onBack={onBack} onDone={onDone} />;
}

function defaultDate(source: ActivityFormSource, initialDate: string | undefined): string {
  const { startDate, endDate } = source.trip;
  if (initialDate && startDate && endDate && initialDate >= startDate && initialDate <= endDate) return initialDate;
  return startDate ?? '';
}

function ActivityForm({
  source,
  initialKind,
  initialDate,
  initialTitle,
  onBack,
  onDone,
}: {
  source: ActivityFormSource;
  initialKind?: ActivityKind;
  initialDate?: string;
  initialTitle?: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const { trip, existing } = source;
  const [input, setInput] = useState<ActivityInput>(
    existing?.input ?? { kind: initialKind ?? 'activity', title: initialTitle?.slice(0, 120) ?? '', subtitle: '', date: defaultDate(source, initialDate), time: '', audience: 'everyone' },
  );
  const [fieldErrors, setFieldErrors] = useState<ActivityFieldErrors | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [going, setGoing] = useState(existing?.going);

  const set = (patch: Partial<ActivityInput>) => setInput((prev) => ({ ...prev, ...patch }));

  async function onSubmit() {
    if (submitting || deleting) return;
    const errors = validateActivityInput(input, trip, LOCALE);
    setFieldErrors(errors);
    if (errors) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      if (existing) await updateActivity(getSupabaseClient(), trip.id, existing.id, existing.dayId, input);
      else await addActivity(getSupabaseClient(), trip.id, input);
      onDone();
    } catch (error) {
      console.warn('Failed to save activity:', error);
      setErrorMessage("Couldn't save this activity. Please try again.");
      setSubmitting(false);
    }
  }

  async function onChoose(wantsToGo: boolean) {
    if (!existing || !going) return;
    await setActivityChoice(getSupabaseClient(), existing.id, wantsToGo);
    setGoing({
      meGoing: wantsToGo,
      people: going.people.map((p) => (p.isMe ? { ...p, going: wantsToGo } : p)),
    });
  }

  async function onDelete() {
    if (!existing || submitting || deleting) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteActivity(getSupabaseClient(), existing.id, existing.dayId);
      onDone();
    } catch (error) {
      console.warn('Failed to delete activity:', error);
      setErrorMessage("Couldn't delete this activity. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <ActivityFormScreen
      mode={existing ? 'edit' : 'add'}
      destination={trip.destination}
      tripDateRange={formatDateRange(trip.startDate, trip.endDate, LOCALE)}
      tripStartDate={trip.startDate}
      tripEndDate={trip.endDate}
      kind={input.kind}
      onKindChange={(kind) => set({ kind })}
      title={input.title}
      onTitleChange={(title) => set({ title })}
      subtitle={input.subtitle}
      onSubtitleChange={(subtitle) => set({ subtitle })}
      date={input.date}
      onDateChange={(date) => set({ date })}
      time={input.time}
      onTimeChange={(time) => set({ time })}
      audience={input.audience}
      onAudienceChange={(audience) => set({ audience })}
      savedAudience={existing?.input.audience}
      going={going}
      onChoose={existing && going ? onChoose : undefined}
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      submitting={submitting}
      onSubmit={onSubmit}
      onBack={onBack}
      onDelete={existing ? onDelete : undefined}
      deleting={deleting}
    />
  );
}
