import { useState } from 'react';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  DaySelector,
  EmptyState,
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
        />
      }
      footer={onAddActivity ? <Button label="Add activity" onPress={() => onAddActivity(day?.isoDate)} testID="itinerary-add-activity" /> : undefined}>
      <TitleBlock title="Itinerary" subtitle="Your day-by-day travel plan" />

      {days.length > 0 ? <DaySelector days={days} selectedKey={day.key} onSelect={setDayKey} /> : null}

      {day?.budget ? <DayBudgetCard locale={locale} {...day.budget} /> : null}

      {entries.length > 0 ? <Timeline entries={entries} /> : <EmptyState icon={CalendarDays} title="No activities planned yet." testID="itinerary-empty" />}

      {planB ? <InsightBanner testID="plan-b-banner" icon={Sparkles} title={planB.title} body={planB.body} /> : null}
    </Screen>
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
