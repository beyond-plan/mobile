import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import {
  AppText,
  Card,
  Divider,
  Icon,
  IconButton,
  IconWell,
  InsightBanner,
  ProgressBar,
  ProgressRing,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedFilter,
  TitleBlock,
  type FilterOption,
} from '@/components/ui';
import {
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Coins,
  Sparkles,
  Wallet,
} from '@/components/ui/icons';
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
 * Budget. Layout follows docs/design/mobile/references/04-budget/approved-budget.png.
 * Wired: the status filter, View All and trip rows (when their handlers are given). Coming soon:
 * notifications. Presentational: Budget Insight. Trip cards use an empty icon well (no
 * approved destination images).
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
    <Screen
      testID="budget-screen"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" unavailable testID="notifications" />} />}>
      <TitleBlock title="Budget" subtitle="Your travel finances, across all trips" />

      <TotalBudgetCard totals={totals} fmt={fmt} />
      {otherCurrencyTrips ? (
        <AppText variant="caption" tone="secondary" testID="budget-excluded">
          {excludedTripsNote(otherCurrencyTrips)}
        </AppText>
      ) : null}

      <SegmentedFilter
        options={filters}
        value={selectedFilter}
        onChange={onSelectFilter}
        accessibilityLabel="Trip status filter"
      />

      <View style={{ gap: spacing.grid }}>
        <SectionHeader title={`Your Trips (${shown.length})`} actionLabel="View All" onAction={onViewAllTrips} />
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
        <InsightBanner
          testID="budget-insight"
          icon={Sparkles}
          title={insight.title}
          body={insight.body}
          trailing={<Icon icon={ChartNoAxesColumnIncreasing} tone="darkText" />}
        />
      ) : null}
    </Screen>
  );
}

function TotalBudgetCard({ totals, fmt }: { totals: BudgetTotals; fmt: (minor: number) => string }) {
  const pct = percentFloor(totals.actualMinor, totals.allocatedMinor);
  return (
    <Card surface="ivory" testID="total-budget-card">
      <View style={{ gap: provisional.cardPadding }}>
        <View className="flex-row items-center" style={{ gap: spacing.grid }}>
          <IconWell icon={Wallet} surface="onIvory" />
          <Divider orientation="vertical" surface="onIvory" />
          <View className="flex-1">
            <AppText variant="label" tone="dark">
              Total Travel Budget
            </AppText>
            <AppText variant="figureLarge" tone="dark">
              {fmt(totals.allocatedMinor)}
            </AppText>
          </View>
          <ProgressRing
            value={totals.allocatedMinor > 0 ? totals.actualMinor / totals.allocatedMinor : 0}
            label={`${pct}%`}
            caption="Spent"
            accessibilityLabel={`${pct} percent of total travel budget spent`}
          />
        </View>
        <Divider surface="onIvory" />
        <View className="flex-row items-center" style={{ gap: spacing.grid }}>
          <Metric icon={Wallet} label="Spent" value={fmt(totals.actualMinor)} />
          <Divider orientation="vertical" surface="onIvory" />
          <Metric icon={CalendarDays} label="Committed" value={fmt(totals.committedMinor)} />
          <Divider orientation="vertical" surface="onIvory" />
          <Metric icon={Coins} label="Remaining" value={fmt(totals.availableMinor)} />
        </View>
      </View>
    </Card>
  );
}

function Metric({ icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <View className="flex-1 flex-row items-center" style={{ gap: spacing.grid / 2 }} accessible accessibilityLabel={`${label} ${value}`}>
      <Icon icon={icon} tone="darkText" size={provisional.icon.smallSize} />
      <View className="flex-1">
        <AppText variant="caption" tone="dark">
          {label}
        </AppText>
        <AppText variant="figureMetric" tone="dark">
          {value}
        </AppText>
      </View>
    </View>
  );
}

function BudgetTripCard({ trip, fmt, onOpen }: { trip: BudgetTrip; fmt: (minor: number) => string; onOpen?: () => void }) {
  const pct = percentFloor(trip.actualMinor, trip.allocatedMinor);
  return (
    <Card
      surface="dark"
      onPress={onOpen}
      accessibilityLabel={onOpen ? `${trip.destination}: ${fmt(trip.actualMinor)} spent of ${fmt(trip.allocatedMinor)}` : undefined}
      testID={`budget-trip-${trip.id}`}>
      <View className="flex-row items-center" style={{ gap: spacing.grid }}>
        <IconWell surface="onDark" size={provisional.iconWellLarge} />
        {/* Name/date column keeps its natural width (capped) so names never break mid-word;
            the amounts column takes the rest and may wrap at the space before "/ total". */}
        <View style={{ flexShrink: 0, maxWidth: '50%', gap: spacing.grid / 2 }}>
          <AppText variant="cardHeading">{trip.destination}</AppText>
          <View className="flex-row items-center" style={{ gap: spacing.grid / 2 }}>
            <Icon icon={CalendarDays} size={provisional.icon.smallSize} />
            <AppText variant="caption">{trip.dateRange}</AppText>
          </View>
          <ProgressBar
            value={trip.allocatedMinor > 0 ? trip.actualMinor / trip.allocatedMinor : 0}
            accessibilityLabel={`${trip.destination}: ${pct} percent of budget spent`}
          />
        </View>
        <Divider orientation="vertical" surface="onDark" />
        <View className="flex-1">
          <AppText variant="caption">
            <AppText variant="labelEmphasis">{fmt(trip.actualMinor)}</AppText> / {fmt(trip.allocatedMinor)}
          </AppText>
          <AppText variant="figure">{pct}%</AppText>
        </View>
        <Icon icon={ChevronRight} />
      </View>
    </Card>
  );
}
