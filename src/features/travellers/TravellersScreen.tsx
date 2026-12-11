import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, CardList, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { RSVP_LABEL, summariseRsvps, summaryLine, type RsvpAnswer, type Traveller } from '@/data/travellers';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type TravellersScreenProps = {
  destination: string;
  /** Owner first, then in the order they joined. */
  travellers: readonly Traveller[];
  /** True while someone is being removed, or while leaving. */
  working: boolean;
  errorMessage: string | null;
  onInvite: () => void;
  /** Sets my own answer for the trip. */
  onAnswer?: (answer: RsvpAnswer) => void;
  /** Owner only: opens the share sheet with a reminder for whoever hasn't answered. */
  onRemind?: () => void;
  /** Opens the phone's dialler for an emergency contact someone shared. */
  onCall?: (phone: string) => void;
  onRemove: (traveller: Traveller) => void;
  /** The owner passes who takes over the trip. */
  onLeave: (newOwnerId?: string) => void;
  onBack: () => void;
};

/**
 * Who is on a trip. No approved design exists; Create Trip style. The owner can remove others, and
 * can leave only after choosing a new owner; anyone else can simply leave (user decisions
 * 2026-12-04). Removing and leaving each ask for a second tap inline, as deleting an activity does.
 */
export function TravellersScreen({ destination, travellers, working, errorMessage, onInvite, onAnswer, onRemind, onCall, onRemove, onLeave, onBack }: TravellersScreenProps) {
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [newOwnerId, setNewOwnerId] = useState<string | null>(null);

  const iAmOwner = travellers.some((t) => t.isMe && t.isOwner);
  const others = travellers.filter((t) => !t.isMe);
  const newOwner = others.find((t) => t.id === newOwnerId);
  const count = travellers.length;
  const me = travellers.find((t) => t.isMe);
  const summary = summariseRsvps(travellers);

  const closeLeave = () => {
    setLeaving(false);
    setNewOwnerId(null);
  };

  return (
    <Screen
      testID="travellers-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={working ? undefined : onBack} testID="travellers-back" />} />}>
      <TitleBlock title="Travellers" subtitle={`${count} ${count === 1 ? 'person' : 'people'} on your ${destination} trip.`} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="travellers-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {onAnswer ? (
        <View style={{ gap: spacing.grid }} testID="rsvp-panel">
          <AppText variant="labelEmphasis">{me?.rsvp ? 'Your answer' : 'Are you coming?'}</AppText>
          <View className="flex-row" style={{ gap: spacing.grid }}>
            {(['in', 'maybe', 'out'] as const).map((a) => (
              <View key={a} className="flex-1">
                <Button
                  label={a === 'in' ? "I'm in" : RSVP_LABEL[a]}
                  accessibilityLabel={me?.rsvp === a ? `${RSVP_LABEL[a]}, your answer` : `Answer ${RSVP_LABEL[a]}`}
                  variant={me?.rsvp === a ? 'ivory' : 'dark'}
                  onPress={() => onAnswer(a)}
                  disabled={working}
                  testID={`rsvp-${a}`}
                />
              </View>
            ))}
          </View>
          <AppText variant="caption" tone="secondary" testID="rsvp-summary">
            {summaryLine(summary)}
          </AppText>
          {iAmOwner && onRemind && summary.waiting > 0 ? (
            <Button label="Remind people" variant="dark" onPress={onRemind} disabled={working} testID="rsvp-remind" />
          ) : null}
        </View>
      ) : null}

      <CardList>
        {travellers.map((t) => (
          <View key={t.id} style={{ gap: spacing.grid, paddingVertical: provisional.layout.group }} testID={`traveller-${t.id}`}>
            <View className="flex-row items-center" style={{ gap: spacing.grid }}>
              <Avatar name={t.name} photoUrl={t.photoUrl} testID={`traveller-avatar-${t.id}`} />
              <View className="flex-1">
                <AppText variant="labelEmphasis">
                  {t.name}
                  {t.isMe ? ' (you)' : ''}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {t.isOwner ? 'Trail Captain' : `Joined ${t.joinedLabel}`}
                  {onAnswer ? ` · ${t.rsvp ? RSVP_LABEL[t.rsvp] : "Hasn't answered"}` : ''}
                </AppText>
              </View>
              {iAmOwner && !t.isMe && removingId !== t.id ? (
                <AppText
                  variant="labelEmphasis"
                  tone="negative"
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${t.name}`}
                  onPress={
                    working
                      ? undefined
                      : () => {
                          closeLeave();
                          setRemovingId(t.id);
                        }
                  }
                  testID={`traveller-remove-${t.id}`}>
                  Remove
                </AppText>
              ) : null}
            </View>
            {t.emergency ? (
              <View style={{ gap: spacing.grid, paddingLeft: spacing.grid }} testID={`traveller-emergency-${t.id}`}>
                <AppText variant="caption" tone="secondary">
                  Emergency info {t.name} shared with this trip
                </AppText>
                {t.emergency.contact ? (
                  <>
                    <AppText variant="label" testID={`traveller-emergency-contact-${t.id}`}>
                      Contact: {t.emergency.contact.name}, {t.emergency.contact.phone}
                    </AppText>
                    {onCall ? (
                      <Button
                        label={`Call ${t.emergency.contact.name}`}
                        accessibilityLabel={`Call ${t.emergency.contact.name}, ${t.name}'s emergency contact`}
                        variant="dark"
                        onPress={() => onCall(t.emergency!.contact!.phone)}
                        testID={`traveller-call-${t.id}`}
                      />
                    ) : null}
                  </>
                ) : null}
                {t.emergency.bloodGroup ? (
                  <AppText variant="label" testID={`traveller-blood-${t.id}`}>
                    Blood group: {t.emergency.bloodGroup}
                  </AppText>
                ) : null}
                {t.emergency.medicalNotes ? (
                  <AppText variant="label" testID={`traveller-medical-${t.id}`}>
                    Medical notes: {t.emergency.medicalNotes}
                  </AppText>
                ) : null}
              </View>
            ) : null}
            {iAmOwner && !t.isMe && removingId === t.id ? (
              <View style={{ gap: spacing.grid }}>
                <AppText variant="label">
                  Remove {t.name}? They lose access to this trip, and the invite link is turned off. What they added stays.
                </AppText>
                <Button label={`Remove ${t.name}`} variant="danger" onPress={() => onRemove(t)} loading={working} testID={`traveller-remove-confirm-${t.id}`} />
                <Button label="Cancel" variant="dark" onPress={() => setRemovingId(null)} disabled={working} testID={`traveller-remove-cancel-${t.id}`} />
              </View>
            ) : null}
          </View>
        ))}
      </CardList>

      {others.length > 0 && !others.some((t) => t.emergency) ? (
        <AppText variant="caption" tone="secondary" testID="travellers-emergency-hint">
          Nobody has shared emergency info yet. You can share yours from Profile, Emergency info.
        </AppText>
      ) : null}

      <Button label="Invite traveller" onPress={onInvite} disabled={working} testID="travellers-invite" />

      {iAmOwner && others.length === 0 ? (
        <AppText variant="caption" tone="secondary" testID="travellers-only-owner">
          You&apos;re the only one on this trip. To remove it, open Edit trip and choose Delete trip.
        </AppText>
      ) : !leaving ? (
        <Button
          label="Leave trip"
          variant="danger"
          onPress={() => {
            setRemovingId(null);
            setLeaving(true);
          }}
          disabled={working}
          testID="travellers-leave"
        />
      ) : (
        <View style={{ gap: spacing.grid }} testID="travellers-leave-panel">
          {iAmOwner ? (
            <>
              <AppText variant="labelEmphasis">Choose the new Trail Captain</AppText>
              {others.map((t) => (
                <Button
                  key={t.id}
                  label={t.name}
                  accessibilityLabel={t.id === newOwnerId ? `${t.name}, chosen as new Trail Captain` : `Make ${t.name} the Trail Captain`}
                  variant={t.id === newOwnerId ? 'ivory' : 'dark'}
                  onPress={() => setNewOwnerId(t.id)}
                  disabled={working}
                  testID={`travellers-new-owner-${t.id}`}
                />
              ))}
              <AppText variant="label">
                {newOwner
                  ? `${newOwner.name} becomes the Trail Captain and you lose access to this trip. What you added stays.`
                  : 'You can leave once someone else owns the trip.'}
              </AppText>
              <Button
                label="Hand over and leave"
                variant="danger"
                onPress={() => onLeave(newOwner?.id)}
                loading={working}
                disabled={!newOwner}
                testID="travellers-leave-confirm"
              />
            </>
          ) : (
            <>
              <AppText variant="label">Leave this trip? You lose access to it. What you added stays.</AppText>
              <Button label="Leave this trip" variant="danger" onPress={() => onLeave()} loading={working} testID="travellers-leave-confirm" />
            </>
          )}
          <Button label="Stay on the trip" variant="dark" onPress={closeLeave} disabled={working} testID="travellers-leave-cancel" />
        </View>
      )}
    </Screen>
  );
}
