import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, EmptyState, Icon, IconButton, PressableOpacity, Screen, ScreenHeader, SectionHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Circle, CircleCheck, ListChecks } from '@/components/ui/icons';
import type { PollErrors } from '@/data/polls';
import { MAX_OPTIONS } from '@/data/polls';
import { useAppSettings } from '@/lib/appSettingsStore';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type PollOptionRow = {
  id: string;
  label: string;
  /** e.g. "3 votes". */
  detail: string;
  /** The signed-in person's vote. */
  selected: boolean;
  /** Ahead of the rest, once the poll is closed. */
  winner: boolean;
};
export type PollCard = {
  id: string;
  question: string;
  closed: boolean;
  /** e.g. "5 votes" or "Closed · 5 votes". */
  summary: string;
  options: readonly PollOptionRow[];
  /** The creator or the trip's owner: may close and delete it. */
  canManage: boolean;
};

export type PollsScreenProps = {
  destination: string;
  polls: readonly PollCard[];
  question: string;
  onQuestionChange: (value: string) => void;
  options: readonly string[];
  onOptionChange: (index: number, value: string) => void;
  onAddOption: () => void;
  errors: PollErrors | null;
  creating: boolean;
  busyIds: ReadonlySet<string>;
  errorMessage: string | null;
  onCreate: () => void;
  onVote: (pollId: string, optionId: string) => void;
  onClose: (pollId: string) => void;
  onDelete: (pollId: string) => void;
  /** Only offered on a closed poll's leading option(s), to the creator or owner. */
  onAddToItinerary: (label: string) => void;
  onBack: () => void;
};

/**
 * Polls for a trip: ask the group, everyone votes, close it, and add the winner to the itinerary.
 * No approved design exists; built from existing components in the Photos/Documents style.
 */
export function PollsScreen({
  destination,
  polls,
  question,
  onQuestionChange,
  options,
  onOptionChange,
  onAddOption,
  errors,
  creating,
  busyIds,
  errorMessage,
  onCreate,
  onVote,
  onClose,
  onDelete,
  onAddToItinerary,
  onBack,
}: PollsScreenProps) {
  // Closing and deleting each ask for a second tap.
  const [confirming, setConfirming] = useState<string | null>(null);
  const paused = !useAppSettings().pollsEnabled;

  return (
    <Screen
      testID="polls-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={creating ? undefined : onBack} testID="polls-back" />} />}>
      <TitleBlock title="Polls" overline={destination} subtitle="Can't decide? Ask the group. Everyone votes, and the winner can go straight into the itinerary." />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="polls-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Card surface="dark" testID="polls-form">
        <View style={{ gap: spacing.grid }}>
          <TextField label="Question" placeholder="e.g. Which dinner on Friday?" value={question} onChangeText={onQuestionChange} autoCapitalize="sentences" editable={!creating} error={errors?.question} testID="polls-question" />
          {options.map((value, i) => (
            <TextField
              key={i}
              label={`Option ${i + 1}`}
              value={value}
              onChangeText={(v) => onOptionChange(i, v)}
              autoCapitalize="sentences"
              editable={!creating}
              testID={`polls-option-${i}`}
            />
          ))}
          {errors?.options ? (
            <AnnouncedText variant="caption" tone="negative" testID="polls-options-error">
              {errors.options}
            </AnnouncedText>
          ) : null}
          {options.length < MAX_OPTIONS ? (
            <AppText variant="labelEmphasis" tone="ivory" accessibilityRole="button" onPress={creating ? undefined : onAddOption} testID="polls-add-option">
              Add another option
            </AppText>
          ) : null}
          {paused ? (
            <AnnouncedText variant="caption" tone="negative" testID="polls-paused">
              New polls are paused for the moment. You can still vote.
            </AnnouncedText>
          ) : null}
          <Button label="Start poll" onPress={onCreate} loading={creating} disabled={paused} testID="polls-create" />
        </View>
      </Card>

      {polls.length === 0 ? (
        <EmptyState icon={ListChecks} title="No polls yet." testID="polls-empty" />
      ) : (
        <View style={{ gap: provisional.layout.section }}>
          <SectionHeader title="Polls" />
          {polls.map((poll) => {
            const busy = busyIds.has(poll.id);
            const asking = (kind: 'close' | 'delete') => confirming === `${kind}-${poll.id}`;
            return (
              <Card key={poll.id} surface="dark" testID={`poll-${poll.id}`}>
                <View style={{ gap: spacing.grid }}>
                  <View>
                    <AppText variant="heading">{poll.question}</AppText>
                    <AppText variant="caption" tone="secondary" testID={`poll-summary-${poll.id}`}>
                      {poll.summary}
                    </AppText>
                  </View>

                  {poll.options.map((o) => (
                    <View key={o.id} style={{ gap: spacing.grid }}>
                      <PressableOpacity
                        onPress={poll.closed || busy ? undefined : () => onVote(poll.id, o.id)}
                        accessibilityRole={poll.closed ? undefined : 'radio'}
                        accessibilityLabel={`${o.label}, ${o.detail}${o.selected ? ', your vote' : ''}${o.winner ? ', winner' : ''}`}
                        accessibilityState={poll.closed ? undefined : { checked: o.selected }}
                        testID={`poll-option-${o.id}`}
                        className="min-h-touch flex-row items-center"
                        style={{ gap: provisional.layout.group }}>
                        {poll.closed ? null : <Icon icon={o.selected ? CircleCheck : Circle} tone={o.selected ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.smallSize} />}
                        <View className="flex-1">
                          <AppText variant={o.winner ? 'labelEmphasis' : 'label'}>{o.label}</AppText>
                          <AppText variant="caption" tone="secondary">
                            {o.detail}
                            {poll.closed && o.winner ? ' · Winner' : ''}
                            {poll.closed && o.selected ? ' · Your vote' : ''}
                          </AppText>
                        </View>
                      </PressableOpacity>
                      {poll.closed && o.winner && poll.canManage ? (
                        <Button label="Add to itinerary" accessibilityLabel={`Add ${o.label} to the itinerary`} variant="dark" onPress={() => onAddToItinerary(o.label)} disabled={busy} testID={`poll-itinerary-${o.id}`} />
                      ) : null}
                    </View>
                  ))}

                  {poll.canManage ? (
                    <View style={{ gap: spacing.grid }}>
                      {!poll.closed ? (
                        asking('close') ? (
                          <>
                            <AppText variant="label">Close this poll? No one can vote after that.</AppText>
                            <Button
                              label="Yes, close it"
                              onPress={() => {
                                setConfirming(null);
                                onClose(poll.id);
                              }}
                              loading={busy}
                              testID={`poll-close-confirm-${poll.id}`}
                            />
                            <Button label="Cancel" variant="dark" onPress={() => setConfirming(null)} disabled={busy} testID={`poll-close-cancel-${poll.id}`} />
                          </>
                        ) : (
                          <Button label="Close poll" variant="dark" onPress={() => setConfirming(`close-${poll.id}`)} disabled={busy} testID={`poll-close-${poll.id}`} />
                        )
                      ) : null}
                      {asking('delete') ? (
                        <>
                          <AppText variant="label">Delete this poll and its votes? This can&apos;t be undone.</AppText>
                          <Button
                            label="Delete poll"
                            variant="danger"
                            onPress={() => {
                              setConfirming(null);
                              onDelete(poll.id);
                            }}
                            loading={busy}
                            testID={`poll-delete-confirm-${poll.id}`}
                          />
                          <Button label="Keep it" variant="dark" onPress={() => setConfirming(null)} disabled={busy} testID={`poll-delete-cancel-${poll.id}`} />
                        </>
                      ) : (
                        <AppText
                          variant="labelEmphasis"
                          tone="secondary"
                          accessibilityRole="button"
                          accessibilityLabel={`Delete poll: ${poll.question}`}
                          onPress={busy ? undefined : () => setConfirming(`delete-${poll.id}`)}
                          testID={`poll-delete-${poll.id}`}>
                          Delete
                        </AppText>
                      )}
                    </View>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
