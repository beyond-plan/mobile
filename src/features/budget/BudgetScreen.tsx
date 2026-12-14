import { View } from 'react-native';

import {
  AppText,
  Card,
  FilterChips,
  Icon,
  InsightBanner,
  PhotoSurface,
  PressableOpacity,
  ProgressBar,
  Screen,
  SectionHeader,
  type FilterOption,
} from '@/components/ui';
import { ChartNoAxesColumnIncreasing, ChevronRight, Sparkles } from '@/components/ui/icons';
import { destinationPhoto } from '@/lib/destinationPhotos';
import { excludedTripsNote, formatMoney, percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';
import type { TripStatus } from '@/types/database';

export type BudgetFilterKey = 'all' | 'active' | 'upcoming' | 'completed';

/**
 * Global budget totals (trip currency already converted to the user's currency upstream).
 * Approved mapping: Total = Allocated, Spent = Actual, Committed = Committed, Remaining = Available.
 */
export type BudgetTotals = {
  allocatedMinor: number;
  actualMinor: number;
  committedMinor: number;
  availableMinor: number;
};

export type BudgetTrip = {
  id: string;
  destination: string;
  /** The name to show when the trip has several stops (e.g. Vietnam); the destination still picks the photo. */
  title?: string;
  /** Display string, e.g. "Jun 10 – Jun 20". */
  dateRange: string;
  actualMinor: number;
  allocatedMinor: number;
  /** This trip's own currency, if it isn't the screen's. */
  currency?: string;
  /** Date-driven status, used by the filter. Without one a trip only shows under "All Trips". */
  status?: TripStatus;
};

export type BudgetScreenProps = {
  locale: string;
  currency: string;
  totals: BudgetTotals;
  /** Trips left out of the totals because they use another currency. */
  otherCurrencyTrips?: number;
  /** Filter options with display labels (counts come from the data source). */
  filters: readonly FilterOption<BudgetFilterKey>[];
  /** Option shown as selected. */
  selectedFilter: BudgetFilterKey;
  /** Makes the filter work: choosing an option lists only matching trips. Omit for display-only. */
  onSelectFilter?: (key: BudgetFilterKey) => void;
  /** Every trip; the screen lists the ones matching the selected filter. Totals cover all of them. */
  trips: readonly BudgetTrip[];
  insight: { title: string; body: string } | null;
  /** Each trip row opens that trip's budget and expenses. */
  onOpenTrip?: (tripId: string) => void;
  /** "View All": opens the Trips tab, like Home's (user decision 2026-12-04). */
  onViewAllTrips?: () => void;
};

/**
 * Budget, redesigned 2026-12-05 (user decision "elevated redesign"; replaces the approved
 * reference). The total has the full width so large amounts never break, with Spent, Committed and
 * Remaining listed under one bar; green means money left, coral means over budget. Each trip shows
 * its photo and progress. Controls without a callback are presentational.
 */
export function BudgetScreen({
  locale,
  currency,
  totals,
  otherCurrencyTrips,
  filters,
  selectedFilter,
  trips,
  insight,
  onOpenTrip,
  onViewAllTrips,
  onSelectFilter,
}: BudgetScreenProps) {
  const fmt = (minor: number) => formatMoney(minor, currency, locale);
  const shown = selectedFilter === 'all' ? trips : trips.filter((t) => t.status === selectedFilter);
  return (
    <Screen testID="budget-screen" sectionGap={provisional.layout.section}>
      <View style={{ gap: provisional.layout.group }}>
        <View style={{ paddingTop: provisional.layout.group }}>
          <AppText variant="overline" tone="secondary">
            Across all trips
          </AppText>
          <AppText variant="display" accessibilityRole="header">
            Budget
          </AppText>
        </View>
        <TotalBudgetCard totals={totals} fmt={fmt} />
        {otherCurrencyTrips ? (
          <AppText variant="caption" tone="secondary" testID="budget-excluded">
            {excludedTripsNote(otherCurrencyTrips)}
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: provisional.layout.group }}>
        <SectionHeader title={`Your Trips (${shown.length})`} actionLabel="View All" onAction={onViewAllTrips} />
        <FilterChips options={filters} value={selectedFilter} onChange={onSelectFilter} accessibilityLabel="Trip status filter" />
        {shown.map((t) => (
          <BudgetTripCard key={t.id} trip={t} fmt={(minor) => formatMoney(minor, t.currency ?? currency, locale)} onOpen={onOpenTrip ? () => onOpenTrip(t.id) : undefined} />
        ))}
        {shown.length === 0 && selectedFilter !== 'all' ? (
          <AppText variant="label" tone="secondary" testID="budget-filter-empty">
            No {selectedFilter} trips.
          </AppText>
        ) : null}
      </View>

      {insight ? (
        <InsightBanner testID="budget-insight" icon={Sparkles} title={insight.title} body={insight.body} trailing={<Icon icon={ChartNoAxesColumnIncreasing} tone="darkText" />} />
      ) : null}
    </Screen>
  );
}

function TotalBudgetCard({ totals, fmt }: { totals: BudgetTotals; fmt: (minor: number) => string }) {
  const pct = percentFloor(totals.actualMinor, totals.allocatedMinor);
  const over = totals.availableMinor < 0;
  return (
    <Card surface="dark" testID="total-budget-card" style={{ padding: spacing.screenMargin }}>
      <View style={{ gap: provisional.layout.group }}>
        <View>
          <AppText variant="overline" tone="secondary">
            Total travel budget
          </AppText>
          <AppText variant="amountHero" numberOfLines={1} adjustsFontSizeToFit>
            {fmt(totals.allocatedMinor)}
          </AppText>
        </View>
        <ProgressBar
          value={totals.allocatedMinor > 0 ? totals.actualMinor / totals.allocatedMinor : 0}
          tone={over ? 'negative' : 'ivory'}
          accessibilityLabel={`${pct} percent of total travel budget spent`}
        />
        <AppText variant="label" tone="secondary">
          <AppText variant="labelEmphasis">{pct}%</AppText> used
        </AppText>
        <View style={{ gap: spacing.grid }}>
          <Metric label="Spent" value={fmt(totals.actualMinor)} />
          <Metric label="Committed" value={fmt(totals.committedMinor)} />
          <Metric label={over ? 'Over budget' : 'Remaining'} value={fmt(Math.abs(totals.availableMinor))} tone={over ? 'negative' : 'positive'} />
        </View>
      </View>
    </Card>
  );
}

function Metric({ label, value, tone = 'white' }: { label: string; value: string; tone?: 'white' | 'positive' | 'negative' }) {
  return (
    <View className="flex-row items-center justify-between" style={{ gap: provisional.layout.group }} accessible accessibilityLabel={`${label} ${value}`}>
      <AppText variant="label" tone="secondary">
        {label}
      </AppText>
      <AppText variant="heading" tone={tone}>
        {value}
      </AppText>
    </View>
  );
}

function BudgetTripCard({ trip, fmt, onOpen }: { trip: BudgetTrip; fmt: (minor: number) => string; onOpen?: () => void }) {
  const pct = percentFloor(trip.actualMinor, trip.allocatedMinor);
  const left = trip.allocatedMinor - trip.actualMinor;
  const over = trip.allocatedMinor > 0 && left < 0;
  const photo = destinationPhoto(trip.destination);
  const standing = trip.allocatedMinor === 0 ? 'No budget set' : over ? `${fmt(-left)} over` : `${fmt(left)} left`;
  return (
    <PressableOpacity
      onPress={onOpen}
      accessibilityLabel={`${trip.title ?? trip.destination}: ${fmt(trip.actualMinor)} spent of ${fmt(trip.allocatedMinor)}, ${standing}`}
      testID={`budget-trip-${trip.id}`}
      className="min-h-touch rounded-card bg-card"
      style={{ padding: provisional.cardPadding, gap: provisional.layout.group }}>
      <View className="flex-row items-center" style={{ gap: provisional.layout.group }}>
        <PhotoSurface source={photo.source} imageLabel={photo.general ? photo.label : `${trip.destination} thumbnail`} width={provisional.iconWellLarge} height={provisional.iconWellLarge} grayscale={trip.status === 'completed'} />
        <View className="flex-1">
          <AppText variant="heading">{trip.title ?? trip.destination}</AppText>
          <AppText variant="caption" tone="secondary">
            {trip.dateRange}
          </AppText>
        </View>
        <AppText variant="heading" tone={over ? 'negative' : 'white'}>
          {pct}%
        </AppText>
        {onOpen ? <Icon icon={ChevronRight} tone="secondaryText" size={20} /> : null}
      </View>
      <ProgressBar value={trip.allocatedMinor > 0 ? trip.actualMinor / trip.allocatedMinor : 0} tone={over ? 'negative' : 'ivory'} accessibilityLabel={`${trip.destination}: ${pct} percent of budget spent`} />
      <View className="flex-row flex-wrap justify-between" style={{ columnGap: spacing.grid }}>
        <AppText variant="caption" tone="secondary">
          {fmt(trip.actualMinor)} of {fmt(trip.allocatedMinor)}
        </AppText>
        <AppText variant="caption" tone={over ? 'negative' : 'secondary'}>
          {standing}
        </AppText>
      </View>
    </PressableOpacity>
  );
}
