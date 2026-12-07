import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { closePoll, createPoll, deletePoll, fetchPollsData, validatePoll, votePoll, type PollErrors } from '@/data/polls';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { PollsScreen, type PollCard } from '@/features/polls/PollsScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

const plural = (n: number) => `${n} ${n === 1 ? 'vote' : 'votes'}`;

/** A trip's polls: start one, vote, close it (creator or owner), and add the winner to the itinerary. */
export default function PollsRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useAuth().session?.user.id ?? null;
  const load = useCallback(() => fetchPollsData(getSupabaseClient(), tripId, userId!), [tripId, userId]);
  const { state, retry, refresh } = useFocusLoad(tripId && userId ? load : null, "Couldn't load the polls. Please try again.", useCacheKey(`trip:${tripId}:polls`));

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [errors, setErrors] = useState<PollErrors | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Polls" testID="polls-loading" />;
  if (state.status === 'error') return <ErrorScreen title="Polls" message={state.message} actionLabel="Try again" onAction={retry} testID="polls-load-error" />;
  const { trip, polls } = state.data;

  async function onCreate() {
    if (creating) return;
    const invalid = validatePoll(question, options);
    setErrors(invalid);
    setErrorMessage(null);
    if (invalid) return;
    setCreating(true);
    try {
      await createPoll(getSupabaseClient(), trip.id, question, options);
      setQuestion('');
      setOptions(['', '']);
      refresh();
    } catch (e) {
      console.warn('Failed to start poll:', e);
      setErrorMessage("Couldn't start that poll. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function act(pollId: string, run: () => Promise<void>, failure: string) {
    if (busyIds.has(pollId)) return;
    setErrorMessage(null);
    setBusyIds((prev) => new Set(prev).add(pollId));
    try {
      await run();
    } catch (e) {
      console.warn(failure, e);
      setErrorMessage(failure);
    } finally {
      refresh();
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(pollId);
        return next;
      });
    }
  }

  const cards: PollCard[] = polls.map((p) => ({
    id: p.id,
    question: p.question,
    closed: p.closed,
    summary: p.closed ? `Closed · ${plural(p.totalVotes)}` : plural(p.totalVotes),
    options: p.options.map((o) => ({ id: o.id, label: o.label, detail: plural(o.votes), selected: p.myVote === o.id, winner: p.closed && p.leaders.includes(o.id) })),
    canManage: p.createdBy === userId || trip.ownerId === userId,
  }));

  return (
    <PollsScreen
      destination={trip.destination}
      polls={cards}
      question={question}
      onQuestionChange={(v) => (setQuestion(v), setErrors((e) => (e ? { ...e, question: undefined } : e)))}
      options={options}
      onOptionChange={(i, v) => setOptions((prev) => prev.map((o, j) => (j === i ? v : o)))}
      onAddOption={() => setOptions((prev) => [...prev, ''])}
      errors={errors}
      creating={creating}
      busyIds={busyIds}
      errorMessage={errorMessage}
      onCreate={onCreate}
      onVote={(pollId, optionId) => act(pollId, () => votePoll(getSupabaseClient(), pollId, optionId), "Couldn't record your vote. Please try again.")}
      onClose={(pollId) => act(pollId, () => closePoll(getSupabaseClient(), pollId), "Couldn't close that poll. Please try again.")}
      onDelete={(pollId) => act(pollId, () => deletePoll(getSupabaseClient(), pollId), "Couldn't delete that poll. Please try again.")}
      onAddToItinerary={(label) => router.push({ pathname: '/trips/[tripId]/activity/new', params: { tripId, title: label } })}
      onBack={onBack}
    />
  );
}
