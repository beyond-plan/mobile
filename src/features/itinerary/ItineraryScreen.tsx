import { useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  DaySelector,
  Divider,
  IconButton,
  IconWell,
  InsightBanner,
  ProgressRing,
  Screen,
  ScreenHeader,
  Timeline,
  TitleBlock,
  type TimelineEntry,
} from '@/components/ui';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Coffee,
  Ellipsis,
  MapPin,
  Mountain,
  Plane,
  Sparkles,
  TrainFront,
  Utensils,
  Wallet,
} from '@/components/ui/icons';
import { formatMoney } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

/** Grows to share spare width but never shrinks below its content (no mid-word breaks). */
const contentColumn = { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' } as const;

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

export type ItineraryActivity = {
  id: string;
  /** Display string, e.g. "08:00 AM". */
  time: string;
  title: string;
  subtitle?: string;
  kind: ActivityKind;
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
};

/**
 * Itinerary. Layout follows docs/design/mobile/references/03-itinerary/approved-itinerary.png.
 * Wired: back arrow, day selector, and (for real trips) Add activity and the activity rows.
 * "Coming soon": more actions, Plan B arrow.
 * Days without activities show no budget card and a plain-text empty state (undesigned).
 */
export function ItineraryScreen({ locale, days, initialDayKey, planB, onBack, onAddActivity, onOpenActivity }: ItineraryScreenProps) {
  const [dayKey, setDayKey] = useState(initialDayKey);
  const day = days.find((d) => d.key === dayKey) ?? days[0];

  const entries: TimelineEntry[] = (day?.activities ?? []).map((a) => ({
    key: a.id,
    time: a.time,
    title: a.title,
    subtitle: a.subtitle,
    icon: ACTIVITY_ICONS[a.kind],
    onPress: onOpenActivity ? () => onOpenActivity(a.id) : undefined,
  }));

  return (
    <Screen
      testID="itinerary-screen"
      header={
        <ScreenHeader
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="itinerary-back" />}
          right={<IconButton icon={Ellipsis} accessibilityLabel="More actions" unavailable testID="more-actions" />}
        />
      }>
      <TitleBlock title="Itinerary" subtitle="Your day-by-day travel plan" />

      {day?.budget ? <DayBudgetCard locale={locale} {...day.budget} /> : null}

      {days.length > 0 ? <DaySelector days={days} selectedKey={day.key} onSelect={setDayKey} /> : null}

      {entries.length > 0 ? (
        <Timeline entries={entries} />
      ) : (
        // Empty state is undesigned: plain secondary text only.
        <AppText variant="label" tone="secondary" testID="itinerary-empty">
          No activities planned yet.
        </AppText>
      )}

      {onAddActivity ? (
        <Button label="Add activity" variant="dark" onPress={() => onAddActivity(day?.isoDate)} testID="itinerary-add-activity" />
      ) : null}

      {planB ? (
        <InsightBanner
          testID="plan-b-banner"
          icon={Sparkles}
          title={planB.title}
          body={planB.body}
          trailing={<IconButton icon={ArrowRight} variant="dark" accessibilityLabel="Plan B details" unavailable testID="plan-b-details" />}
        />
      ) : null}
    </Screen>
  );
}

function DayBudgetCard({ locale, dayBudgetMinor, remainingMinor, spentPercent, currency }: DayBudgetSummary & { locale: string }) {
  const budget = formatMoney(dayBudgetMinor, currency, locale);
  const remaining = formatMoney(remainingMinor, currency, locale);
  return (
    <Card surface="ivory" testID="day-budget-card">
      <View className="flex-row items-center" style={{ gap: spacing.grid }}>
        <IconWell icon={Wallet} surface="onIvory" />
        <Divider orientation="vertical" surface="onIvory" />
        {/* Columns size to their content so figures never break mid-number. */}
        <View style={contentColumn}>
          <AppText variant="label" tone="dark">
            Day Budget
          </AppText>
          <AppText variant="figureCompact" tone="dark">
            {budget}
          </AppText>
        </View>
        <Divider orientation="vertical" surface="onIvory" />
        <View style={contentColumn}>
          <AppText variant="label" tone="dark">
            Remaining
          </AppText>
          <AppText variant="figureCompact" tone="dark">
            {remaining}
          </AppText>
        </View>
        <ProgressRing
          size={provisional.ring.compactSize}
          value={spentPercent / 100}
          label={`${spentPercent}%`}
          caption="Spent"
          accessibilityLabel={`Day budget ${budget}, ${remaining} remaining, ${spentPercent} percent spent`}
        />
      </View>
    </Card>
  );
}
