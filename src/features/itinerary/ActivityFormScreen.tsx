import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, CalendarMonth, Card, DateInput, Icon, IconButton, PressableOpacity, Screen, ScreenHeader, SegmentedFilter, TextField, TimeInput, TimePanel, TitleBlock } from '@/components/ui';
import { ArrowLeft, ArrowRight, ChevronDown } from '@/components/ui/icons';
import { ACTIVITY_KIND_OPTIONS, type ActivityFieldErrors, type ActivityGoing } from '@/data/itinerary';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { ACTIVITY_ICONS, type ActivityAudience, type ActivityKind } from './ItineraryScreen';

export type ActivityFormScreenProps = {
  mode: 'add' | 'edit';
  destination: string;
  /** e.g. "Jun 10 – Jun 20", shown under the date field. */
  tripDateRange: string;
  /** The trip's first and last day: only days between them can be picked. Null if the trip has none. */
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  kind: ActivityKind;
  onKindChange: (kind: ActivityKind) => void;
  title: string;
  onTitleChange: (value: string) => void;
  subtitle: string;
  onSubtitleChange: (value: string) => void;
  /** YYYY-MM-DD */
  date: string;
  onDateChange: (value: string) => void;
  /** 24-hour HH:MM */
  time: string;
  onTimeChange: (value: string) => void;
  /** Who this is for. */
  audience?: ActivityAudience;
  /** Omit to hide the "Who is this for?" control. */
  onAudienceChange?: (audience: ActivityAudience) => void;
  /** Edit mode: the saved audience, so a change can warn that saving clears joins and skips. */
  savedAudience?: ActivityAudience;
  /** Edit mode: who is going now. Absent if it couldn't load. */
  going?: ActivityGoing;
  /** Join or skip for yourself, saved at once (not part of Save). Rejects on failure. */
  onChoose?: (going: boolean) => Promise<void>;
  fieldErrors: ActivityFieldErrors | null;
  errorMessage: string | null;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  /** Edit mode only. */
  onDelete?: () => void;
  deleting?: boolean;
};

/**
 * Add/edit an itinerary activity. No approved design exists; built in the Create Trip style (user
 * decision 2026-12-03): same header, title block, bold white field labels, TextField, pill submit
 * button, and Create Trip's expand-in-place option list for the type picker. Delete asks for a second
 * tap inline, since no dialog pattern exists in the app yet.
 */
export function ActivityFormScreen({
  mode,
  destination,
  tripDateRange,
  tripStartDate,
  tripEndDate,
  kind,
  onKindChange,
  title,
  onTitleChange,
  subtitle,
  onSubtitleChange,
  date,
  onDateChange,
  time,
  onTimeChange,
  audience = 'everyone',
  onAudienceChange,
  savedAudience,
  going,
  onChoose,
  fieldErrors,
  errorMessage,
  submitting,
  onSubmit,
  onBack,
  onDelete,
  deleting = false,
}: ActivityFormScreenProps) {
  const [kindOpen, setKindOpen] = useState(false);
  // The calendar and the time picker share the space under the two fields, so only one is open.
  const [openPicker, setOpenPicker] = useState<'date' | 'time' | null>(null);
  const toggle = (picker: 'date' | 'time') => setOpenPicker((open) => (open === picker ? null : picker));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [choiceFailed, setChoiceFailed] = useState(false);
  const busy = submitting || deleting;
  const selectedKind = ACTIVITY_KIND_OPTIONS.find((o) => o.key === kind) ?? ACTIVITY_KIND_OPTIONS[0];

  return (
    <Screen
      testID="activity-form-screen"
      header={
        <ScreenHeader
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={busy ? undefined : onBack} testID="activity-form-back" />}
        />
      }
      footer={
        <Button
          label={mode === 'add' ? 'Add to itinerary' : 'Save changes'}
          onPress={onSubmit}
          loading={submitting}
          disabled={deleting}
          radius="full"
          trailingIcon={ArrowRight}
          testID="activity-form-submit"
        />
      }>
      <TitleBlock title={mode === 'add' ? 'Add an activity' : 'Edit activity'} subtitle={`For your ${destination} trip.`} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="activity-form-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View>
        <AppText variant="labelEmphasis" tone="white" style={{ marginBottom: provisional.textField.labelGap }}>
          Type
        </AppText>
        <PressableOpacity
          onPress={busy ? undefined : () => setKindOpen((open) => !open)}
          accessibilityLabel={`Type: ${selectedKind.label}`}
          accessibilityRole="button"
          testID="activity-form-kind-toggle"
          className="min-h-touch flex-row items-center rounded-card border border-border bg-card px-4"
          style={{ gap: spacing.grid }}>
          <Icon icon={ACTIVITY_ICONS[selectedKind.key]} size={provisional.icon.smallSize} />
          <AppText variant="control" className="flex-1">
            {selectedKind.label}
          </AppText>
          <Icon icon={ChevronDown} tone="secondaryText" size={provisional.icon.smallSize} />
        </PressableOpacity>
        {kindOpen ? (
          <View style={{ marginTop: spacing.grid, gap: spacing.grid }}>
            {ACTIVITY_KIND_OPTIONS.map((o) => (
              <Card
                key={o.key}
                onPress={() => {
                  onKindChange(o.key);
                  setKindOpen(false);
                }}
                testID={`activity-form-kind-option-${o.key}`}>
                <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                  <Icon icon={ACTIVITY_ICONS[o.key]} size={provisional.icon.smallSize} />
                  <AppText variant="body">{o.label}</AppText>
                </View>
              </Card>
            ))}
          </View>
        ) : null}
      </View>

      {onAudienceChange ? (
      <View style={{ gap: spacing.grid }}>
        <AppText variant="labelEmphasis" tone="white">
          Who is this for?
        </AppText>
        <SegmentedFilter
          accessibilityLabel="Who is this for"
          value={audience}
          onChange={busy ? undefined : onAudienceChange}
          options={[
            { key: 'everyone', label: 'Everyone' },
            { key: 'optional', label: 'Optional' },
          ]}
        />
        <AppText variant="caption" tone="secondary" testID="activity-form-audience-hint">
          {audience === 'everyone'
            ? 'The whole group is going unless someone skips.'
            : 'Nobody is assumed to go. People join if they want to.'}
        </AppText>
        {savedAudience && savedAudience !== audience ? (
          <AppText variant="caption" tone="negative" testID="activity-form-audience-warning">
            Saving this clears who has joined or skipped.
          </AppText>
        ) : null}
      </View>
      ) : null}

      <TextField
        label="Title"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="What's planned?"
        value={title}
        onChangeText={onTitleChange}
        autoCapitalize="sentences"
        editable={!busy}
        error={fieldErrors?.title}
        testID="activity-form-title"
      />

      <TextField
        label="Details (optional)"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="e.g. booking reference or place"
        value={subtitle}
        onChangeText={onSubtitleChange}
        autoCapitalize="sentences"
        editable={!busy}
        testID="activity-form-subtitle"
      />

      <View className="flex-row" style={{ gap: spacing.grid }}>
        <View className="flex-1">
          <DateInput
            label="Date"
            value={date}
            open={openPicker === 'date'}
            onToggle={busy ? undefined : () => toggle('date')}
            error={fieldErrors?.date}
            testID="activity-form-date"
          />
        </View>
        <View className="flex-1">
          <TimeInput
            label="Time"
            value={time}
            open={openPicker === 'time'}
            onToggle={busy ? undefined : () => toggle('time')}
            error={fieldErrors?.time}
            testID="activity-form-time"
          />
        </View>
      </View>
      {openPicker === 'date' && !busy ? (
        <CalendarMonth
          value={date}
          min={tripStartDate}
          max={tripEndDate}
          onSelect={(day) => {
            onDateChange(day);
            setOpenPicker(null);
          }}
          testID="activity-form-calendar"
        />
      ) : null}
      {openPicker === 'time' && !busy ? (
        <TimePanel value={time} onChange={onTimeChange} onDone={() => setOpenPicker(null)} testID="activity-form-time-panel" />
      ) : null}
      <AppText variant="caption" tone="secondary" testID="activity-form-date-hint">
        Trip dates: {tripDateRange}.
      </AppText>

      {going && going.people.length > 0 ? (
        <View style={{ gap: spacing.grid }} testID="activity-form-going">
          <AppText variant="labelEmphasis" tone="white">
            Who&apos;s going ({going.people.filter((p) => p.going).length}/{going.people.length})
          </AppText>
          {going.people.map((p) => (
            <View key={p.id} className="flex-row items-center" style={{ gap: spacing.grid }} testID={`activity-form-person-${p.id}`}>
              <Avatar name={p.name} photoUrl={p.photoUrl} size={provisional.avatar.smallSize} />
              <AppText variant="body" tone={p.going ? 'white' : 'secondary'} className="flex-1">
                {p.isMe ? 'You' : p.name}
              </AppText>
              <AppText variant="caption" tone="secondary">
                {p.going ? 'Going' : 'Not going'}
              </AppText>
            </View>
          ))}
          {onChoose ? (
            <Button
              label={going.meGoing ? 'Skip this one' : 'Join this one'}
              variant={going.meGoing ? 'dark' : 'ivory'}
              loading={choosing}
              disabled={busy}
              onPress={async () => {
                setChoosing(true);
                setChoiceFailed(false);
                try {
                  await onChoose(!going.meGoing);
                } catch {
                  setChoiceFailed(true);
                } finally {
                  setChoosing(false);
                }
              }}
              testID="activity-form-choose"
            />
          ) : null}
          {choiceFailed ? (
            <AnnouncedText variant="caption" tone="negative" testID="activity-form-choose-error">
              Couldn&apos;t update that. Check your connection and try again.
            </AnnouncedText>
          ) : null}
        </View>
      ) : null}

      {onDelete ? (
        confirmingDelete ? (
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="white">
              Delete this activity? This can&apos;t be undone.
            </AppText>
            <Button label="Delete activity" variant="danger" onPress={onDelete} loading={deleting} disabled={submitting} testID="activity-form-delete-confirm" />
            <AppText
              variant="labelEmphasis"
              tone="ivory"
              onPress={deleting ? undefined : () => setConfirmingDelete(false)}
              accessibilityRole="button"
              testID="activity-form-delete-cancel">
              Keep it
            </AppText>
          </View>
        ) : (
          <Button label="Delete activity" variant="danger" onPress={() => setConfirmingDelete(true)} disabled={busy} testID="activity-form-delete" />
        )
      ) : null}
    </Screen>
  );
}
