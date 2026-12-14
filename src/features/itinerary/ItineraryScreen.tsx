import { useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Icon,
  PressableOpacity,
  DaySelector,
  EmptyState,
  FilterChips,
  IconButton,
  InsightBanner,
  ProgressBar,
  Screen,
  ScreenHeader,
  Timeline,
  TitleBlock,
  type TimelineEntry,
} from '@/components/ui';
import {
  ArrowLeft,
  BedDouble,
  CircleCheck,
  CalendarDays,
  Coffee,
  MapPin,
  Mountain,
  Plane,
  Sparkles,
  TrainFront,
  Utensils,
} from '@/components/ui/icons';
import { formatMoney } from '@/lib/money';
import { GoingStrip } from './GoingStrip';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

/**
 * Activity kinds with an approved Lucide mapping (docs/design/mobile/icon-mapping.md). `flight` and
 * `activity` (user decision 2026-12-03) reuse the Plane and MapPin icons already used by Trip
 * Overview's Add Flight and Add Activity quick actions.
 */
export const ACTIVITY_ICONS = {
  breakfast: Coffee,
  food: Utensils,
  train: TrainFront,
  hotel: BedDouble,
  mountain: Mountain,
  flight: Plane,
  activity: MapPin,
} as const;

export type ActivityKind = keyof typeof ACTIVITY_ICONS;

/** Everyone: the whole group is assumed to go. Optional: only people who joined. */
export type ActivityAudience = 'everyone' | 'optional';

export type ActivityPerson = { id: string; name: string; photoUrl: string | null };

export type ItineraryActivity = {
  id: string;
  /** Display string, e.g. "08:00 AM". */
  time: string;
  /** 24-hour HH:MM, for putting same-time plans together. */
  timeKey?: string;
  title: string;
  subtitle?: string;
  kind: ActivityKind;
  audience?: ActivityAudience;
  /** Are you going? Absent means the traveller list didn't load: shown as for everyone. */
  going?: boolean;
  /** The people going, and how many people are on the trip. */
  goers?: readonly ActivityPerson[];
  totalCount?: number;
  /** Optional, or someone has skipped: only these show who is going. */
  split?: boolean;
};

/**
 * Day budget figures shown on the summary card. Supplied as inputs; their production source and
 * per-day budget semantics are not defined (F7 review). No values are derived here.
 */
export type DayBudgetSummary = {
  dayBudgetMinor: number;
  remainingMinor: number;
  spentPercent: number;
  currency: string;
};

export type ItineraryDay = {
  key: string;
  weekday: string;
  date: string;
  /** YYYY-MM-DD, so "Add activity" can default to the selected day. Absent in sample fixtures. */
  isoDate?: string;
  /** "Day 4 · Hoi An", for a trip with several cities and nights set. */
  dayLabel?: string;
  budget: DayBudgetSummary | null;
  activities: readonly ItineraryActivity[];
};

export type ItineraryScreenProps = {
  locale: string;
  days: readonly ItineraryDay[];
  initialDayKey: string;
  /** Plan B banner content for the trip (no recommendation logic in this scope). */
  planB: { title: string; body: string } | null;
  /** Back navigation (wired). */
  onBack: () => void;
  /** Shows "Add activity"; receives the selected day's YYYY-MM-DD date when there is one. */
  onAddActivity?: (isoDate: string | undefined) => void;
  /** Makes each activity row open that activity. */
  onOpenActivity?: (activityId: string) => void;
  /** Join or skip, for yourself. Rejects if it couldn't be saved. */
  onChoose?: (activityId: string, going: boolean) => Promise<void>;
};

/**
 * Itinerary. Layout follows docs/design/mobile/references/03-itinerary/approved-itinerary.png.
 * Wired: back arrow, day selector, and (for real trips) Add activity and the activity rows.
 * Days without activities show no budget card and a plain-text empty state (undesigned).
 */
export function ItineraryScreen({ locale, days, initialDayKey, planB, onBack, onAddActivity, onOpenActivity, onChoose }: ItineraryScreenProps) {
  const [dayKey, setDayKey] = useState(initialDayKey);
  const day = days.find((d) => d.key === dayKey) ?? days[0];
  const [view, setView] = useState<'all' | 'mine'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [choiceError, setChoiceError] = useState(false);

  const dayActivities = day?.activities ?? [];
  const hasSplit = dayActivities.some((a) => a.split);
  const mine = dayActivities.filter((a) => a.going !== false);
  // The filter only exists on a day where plans are split, so a normal day stays as plain as before.
  const shown = hasSplit && view === 'mine' ? mine : dayActivities;
  const hidden = dayActivities.length - shown.length;

  async function choose(activityId: string, going: boolean) {
    if (!onChoose || busyId) return;
    setBusyId(activityId);
    setChoiceError(false);
    try {
      await onChoose(activityId, going);
    } catch {
      setChoiceError(true);
    } finally {
      setBusyId(null);
    }
  }

  const entries: TimelineEntry[] = shown.map((a, i) => {
    const muted = a.going === false;
    const total = a.totalCount ?? 0;
    const goers = a.goers ?? [];
    // Same-start plans sit together when at least one of them is split.
    const sameTime = a.timeKey ? shown.filter((o) => o.timeKey === a.timeKey) : [];
    const firstOfGroup = sameTime.length > 1 && sameTime.some((o) => o.split) && shown[i - 1]?.timeKey !== a.timeKey;
    const canJoin = onChoose && a.going === false;
    const canLeave = onChoose && a.going === true && a.audience === 'optional';
    return {
      key: a.id,
      time: a.time,
      title: a.title,
      subtitle: a.subtitle,
      icon: ACTIVITY_ICONS[a.kind],
      onPress: onOpenActivity ? () => onOpenActivity(a.id) : undefined,
      muted,
      groupLabel: firstOfGroup ? 'Same time' : undefined,
      extra: a.split && total > 0 ? <GoingStrip people={goers} total={total} testID={`going-${a.id}`} /> : undefined,
      spokenExtra: a.split && total > 0 ? `${a.going ? "You're going" : "You're not going"}. ${goers.length} of ${total} going.` : undefined,
      action: canJoin || canLeave ? (
        <GoingButton going={!canJoin} busy={busyId === a.id} onPress={() => choose(a.id, canJoin ? true : false)} title={a.title} testID={`choose-${a.id}`} />
      ) : undefined,
    };
  });

  return (
    <Screen
      testID="itinerary-screen"
      header={
        <ScreenHeader
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="itinerary-back" />}
        />
      }
      footer={onAddActivity ? <Button label="Add activity" onPress={() => onAddActivity(day?.isoDate)} testID="itinerary-add-activity" /> : undefined}>
      <TitleBlock title="Itinerary" subtitle="Your day-by-day travel plan" />

      {days.length > 0 ? <DaySelector days={days} selectedKey={day.key} onSelect={setDayKey} /> : null}

      {day?.dayLabel ? (
        <AppText variant="labelEmphasis" tone="ivory" testID="itinerary-day-label">
          {day.dayLabel}
        </AppText>
      ) : null}

      {day?.budget ? <DayBudgetCard locale={locale} {...day.budget} /> : null}

      {hasSplit ? (
        <View style={{ gap: spacing.grid }}>
          <AppText variant="label" tone="secondary" testID="itinerary-day-summary">
            {dayActivities.length} {dayActivities.length === 1 ? 'plan' : 'plans'} · you&apos;re in {mine.length}
          </AppText>
          <FilterChips
            accessibilityLabel="Show plans"
            value={view}
            onChange={setView}
            options={[
              { key: 'all', label: 'All' },
              { key: 'mine', label: 'Mine' },
            ]}
          />
        </View>
      ) : null}

      {choiceError ? (
        <AppText variant="caption" tone="negative" accessibilityRole="alert" testID="itinerary-choice-error">
          Couldn&apos;t update that. Check your connection and try again.
        </AppText>
      ) : null}

      {entries.length > 0 ? <Timeline entries={entries} /> : <EmptyState icon={CalendarDays} title="No activities planned yet." testID="itinerary-empty" />}

      {hidden > 0 ? (
        <AppText variant="labelEmphasis" tone="ivory" onPress={() => setView('all')} accessibilityRole="button" testID="itinerary-show-others">
          Show {hidden} {hidden === 1 ? 'other' : 'others'}
        </AppText>
      ) : null}

      {planB ? <InsightBanner testID="plan-b-banner" icon={Sparkles} title={planB.title} body={planB.body} /> : null}
    </Screen>
  );
}

function GoingButton({ going, busy, onPress, title, testID }: { going: boolean; busy: boolean; onPress: () => void; title: string; testID: string }) {
  return (
    <PressableOpacity
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={going ? `Going to ${title}. Double tap to skip.` : `Join ${title}`}
      testID={testID}
      className={`min-h-touch flex-row items-center justify-center rounded-full border px-4 ${going ? 'border-border' : 'border-ivory-primary bg-ivory-primary'}`}
      style={{ gap: spacing.grid / 2, opacity: busy ? 0.5 : 1 }}>
      {going ? <Icon icon={CircleCheck} size={16} /> : null}
      <AppText variant="labelEmphasis" tone={going ? 'white' : 'dark'}>
        {going ? 'Going' : 'Join'}
      </AppText>
    </PressableOpacity>
  );
}

function DayBudgetCard({ locale, dayBudgetMinor, remainingMinor, spentPercent, currency }: DayBudgetSummary & { locale: string }) {
  const budget = formatMoney(dayBudgetMinor, currency, locale);
  const remaining = formatMoney(remainingMinor, currency, locale);
  const over = remainingMinor < 0;
  return (
    <Card surface="dark" testID="day-budget-card" style={{ padding: spacing.screenMargin }}>
      <View style={{ gap: provisional.layout.group }}>
        <View className="flex-row flex-wrap justify-between" style={{ gap: provisional.layout.group }}>
          <Figure label="Day Budget" value={budget} />
          <Figure label={over ? 'Over budget' : 'Remaining'} value={over ? formatMoney(-remainingMinor, currency, locale) : remaining} tone={over ? 'negative' : 'positive'} />
        </View>
        <ProgressBar
          value={spentPercent / 100}
          tone={over ? 'negative' : 'ivory'}
          accessibilityLabel={`Day budget ${budget}, ${remaining} remaining, ${spentPercent} percent spent`}
        />
        <View className="flex-row" style={{ gap: spacing.grid / 2 }}>
          <AppText variant="caption" tone="secondary">
            {spentPercent}%
          </AppText>
          <AppText variant="caption" tone="secondary">
            Spent
          </AppText>
        </View>
      </View>
    </Card>
  );
}

function Figure({ label, value, tone = 'white' }: { label: string; value: string; tone?: 'white' | 'positive' | 'negative' }) {
  return (
    <View>
      <AppText variant="overline" tone="secondary">
        {label}
      </AppText>
      <AppText variant="title" tone={tone}>
        {value}
      </AppText>
    </View>
  );
}
