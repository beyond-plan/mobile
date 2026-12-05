import { Image, View, type ImageSourcePropType } from 'react-native';

import {
  AppText,
  Card,
  Divider,
  Icon,
  IconButton,
  MissingImageArea,
  PressableOpacity,
  ProgressRing,
  Screen,
  ScreenHeader,
  SectionHeader,
  ShortcutTile,
  StatusPill,
  TitleBlock,
} from '@/components/ui';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  BookText,
  Plane,
  Wallet,
} from '@/components/ui/icons';
import { formatMoney, percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

/** Status pill treatment chosen by the data source (status rules are defined in F7). */
export type StatusDisplay = { label: string; tone: 'emphasis' | 'muted' };

/**
 * Destination photos, one per entry in src/data/destinations.ts's curated list — see
 * assets/images/destinations/CREDITS.md for source/photographer/license per photo. Any destination
 * outside that curated list falls back to MissingImageArea below; this map is intentionally bounded
 * to the curated list, not a general-purpose image lookup for arbitrary destination strings.
 */
export const DESTINATION_PHOTOS: Record<string, ImageSourcePropType> = {
  Switzerland: require('../../../assets/images/destinations/switzerland-grimsel-pass.jpg'),
  Dubai: require('../../../assets/images/destinations/dubai-skyline.jpg'),
  Paris: require('../../../assets/images/destinations/paris-eiffel-tower.jpg'),
  London: require('../../../assets/images/destinations/london-tower-bridge.jpg'),
  Rome: require('../../../assets/images/destinations/rome-colosseum.jpg'),
  Tokyo: require('../../../assets/images/destinations/tokyo-shibuya-sky.jpg'),
  Kyoto: require('../../../assets/images/destinations/kyoto-fushimi-inari.jpg'),
  Bali: require('../../../assets/images/destinations/bali-tegalalang-rice-terrace.jpg'),
  'New York': require('../../../assets/images/destinations/new-york-skyline.jpg'),
  Singapore: require('../../../assets/images/destinations/singapore-marina-bay-sands.jpg'),
  Bangkok: require('../../../assets/images/destinations/bangkok-wat-arun.jpg'),
  Barcelona: require('../../../assets/images/destinations/barcelona-sagrada-familia.jpg'),
  Amsterdam: require('../../../assets/images/destinations/amsterdam-canal-houses.jpg'),
  Istanbul: require('../../../assets/images/destinations/istanbul-hagia-sophia.jpg'),
  Maldives: require('../../../assets/images/destinations/maldives-noonu-atoll.jpg'),
  Sydney: require('../../../assets/images/destinations/sydney-opera-house.jpg'),
  'Cape Town': require('../../../assets/images/destinations/cape-town-table-mountain.jpg'),
  Santorini: require('../../../assets/images/destinations/santorini-oia.jpg'),
  Reykjavik: require('../../../assets/images/destinations/reykjavik-hallgrimskirkja.jpg'),
  Marrakesh: require('../../../assets/images/destinations/marrakesh-spice-market.jpg'),
};

export type HomeTrip = {
  id: string;
  destination: string;
  /** Display string, e.g. "Jun 10 – Jun 20" (date formatting is owned by the data layer). */
  dateRange: string;
  status: StatusDisplay;
};

export type HomeNextTrip = {
  id: string;
  destination: string;
  dateRange: string;
  /** Display string, e.g. "10 Days". Null when a duration can't be computed (one or both dates
   * missing — dates are optional, 2026-11-28) — the separator and label are both omitted, not shown
   * as blank/zero. */
  durationLabel: string | null;
};

export type HomeScreenProps = {
  /** Locale for money formatting. */
  locale: string;
  greetingName: string;
  upcomingTripCount: number;
  nextTrip: HomeNextTrip | null;
  trips: readonly HomeTrip[];
  /** Global Travel Budget: spent / total (Actual ÷ Allocated), per the approved Home reference. */
  globalBudget: { actualMinor: number; allocatedMinor: number; currency: string } | null;
  /** Opens the Next Trip's itinerary. */
  onOpenItinerary?: (tripId: string) => void;
  /** "Plan a Trip" shortcut → Create Trip. */
  onPlanTrip?: () => void;
  /** Next Trip arrow and each "Your Trips" row → that trip's Overview. */
  onOpenTrip?: (tripId: string) => void;
  /** "View All" → the Trips tab. */
  onViewAllTrips?: () => void;
  /** Documents shortcut → the Next Trip's documents. */
  onOpenDocuments?: (tripId: string) => void;
  /** Expenses shortcut → the Budget tab. */
  onOpenBudget?: () => void;
};

/**
 * Home. Header, Next Trip card and content follow docs/design/mobile/references/01-home/approved-home.png;
 * the shortcuts, trip list and budget card follow the 2026-12-05 revision in screens/01-home.md.
 * Each callback wires the matching control; a control without one renders presentational (no
 * role/action). "Coming soon": notifications.
 * Empty states (no next trip, no trips, no budget) are undesigned: the section is omitted.
 */
export function HomeScreen({
  locale,
  greetingName,
  upcomingTripCount,
  nextTrip,
  trips,
  globalBudget,
  onOpenItinerary,
  onPlanTrip,
  onOpenTrip,
  onViewAllTrips,
  onOpenDocuments,
  onOpenBudget,
}: HomeScreenProps) {
  return (
    <Screen
      testID="home-screen"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" unavailable testID="notifications" />} />}>
      <TitleBlock
        title={`Hi ${greetingName},`}
        subtitle={
          <>
            You have{' '}
            <AppText variant="body" tone="ivory">
              {upcomingTripCount}
            </AppText>{' '}
            upcoming {upcomingTripCount === 1 ? 'trip' : 'trips'}.
          </>
        }
      />

      <View style={{ gap: spacing.grid }}>
        {nextTrip ? <NextTripCard trip={nextTrip} onOpen={onOpenTrip ? () => onOpenTrip(nextTrip.id) : undefined} /> : null}

        <View className="flex-row" style={{ gap: provisional.shortcutTile.gap }}>
          <ShortcutTile icon={Plane} title="Plan a Trip" helper="Create a new trip" testID="shortcut-plan" onPress={onPlanTrip} />
          <ShortcutTile
            icon={CalendarDays}
            title="Itinerary"
            helper="Day-by-day plans"
            testID="shortcut-itinerary"
            onPress={nextTrip && onOpenItinerary ? () => onOpenItinerary(nextTrip.id) : undefined}
          />
        </View>
        <View className="flex-row" style={{ gap: provisional.shortcutTile.gap }}>
          <ShortcutTile icon={Wallet} title="Expenses" helper="Track your spending" testID="shortcut-expenses" onPress={onOpenBudget} />
          <ShortcutTile
            icon={BookText}
            title="Documents"
            helper="Visas, tickets & more"
            testID="shortcut-documents"
            onPress={nextTrip && onOpenDocuments ? () => onOpenDocuments(nextTrip.id) : undefined}
          />
        </View>
      </View>

      {trips.length > 0 ? (
        <View style={{ gap: spacing.grid }}>
          <SectionHeader title="Your Trips" actionLabel="View All" onAction={onViewAllTrips} />
          <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
            {trips.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider /> : null}
                <HomeTripRow trip={t} onOpen={onOpenTrip ? () => onOpenTrip(t.id) : undefined} />
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {globalBudget ? <GlobalBudgetCard locale={locale} {...globalBudget} /> : null}
    </Screen>
  );
}

function NextTripCard({ trip, onOpen }: { trip: HomeNextTrip; onOpen?: () => void }) {
  const photoSource = DESTINATION_PHOTOS[trip.destination];
  return (
    <View
      testID="next-trip-card"
      className="overflow-hidden rounded-card"
      style={{ height: provisional.heroCardHeight }}>
      {photoSource ? (
        <Image
          source={photoSource}
          resizeMode="cover"
          accessibilityLabel={`${trip.destination} destination photo`}
          testID="next-trip-photo"
          className="absolute inset-0"
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <MissingImageArea
          description={`${trip.destination} destination photo`}
          testID="next-trip-photo-missing"
          className="absolute inset-0"
        />
      )}
      <View className="flex-1 justify-end" style={{ padding: provisional.cardPadding, gap: spacing.grid }}>
        <StatusPill label="Next Trip" tone="emphasis" />
        <AppText variant="heroHeading">{trip.destination}</AppText>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center" style={{ gap: spacing.grid }}>
            <Icon icon={CalendarDays} size={provisional.icon.smallSize} />
            <AppText variant="label">
              {trip.dateRange}
              {trip.durationLabel ? ` · ${trip.durationLabel}` : ''}
            </AppText>
          </View>
          <IconButton
            icon={ArrowRight}
            variant="ivory"
            accessibilityLabel={`${trip.destination} trip details`}
            onPress={onOpen}
            testID="next-trip-open"
          />
        </View>
      </View>
    </View>
  );
}

function HomeTripRow({ trip, onOpen }: { trip: HomeTrip; onOpen?: () => void }) {
  const photoSource = DESTINATION_PHOTOS[trip.destination];
  return (
    <PressableOpacity
      onPress={onOpen}
      accessibilityLabel={`${trip.destination}, ${trip.dateRange}, ${trip.status.label}`}
      testID={`home-trip-open-${trip.id}`}>
      <View className="min-h-touch flex-row items-center" style={{ gap: provisional.cardPadding * 0.75, paddingVertical: spacing.grid }} testID={`home-trip-${trip.id}`}>
          {photoSource ? (
            <Image
              source={photoSource}
              resizeMode="cover"
              accessibilityLabel={`${trip.destination} thumbnail`}
              testID={`home-trip-thumb-${trip.id}`}
              className="rounded-xl"
              style={{ width: provisional.iconWellLarge, height: provisional.iconWellLarge }}
            />
          ) : (
            <MissingImageArea
              description={`${trip.destination} thumbnail`}
              testID={`home-trip-thumb-missing-${trip.id}`}
              className="rounded-xl"
              style={{ width: provisional.iconWellLarge, height: provisional.iconWellLarge }}
            />
          )}
          <View className="flex-1">
            <AppText variant="cardHeading">{trip.destination}</AppText>
            <AppText variant="label">{trip.dateRange}</AppText>
          </View>
        <View>
          <StatusPill label={trip.status.label} tone={trip.status.tone} />
        </View>
      </View>
    </PressableOpacity>
  );
}

function GlobalBudgetCard({
  locale,
  actualMinor,
  allocatedMinor,
  currency,
}: {
  locale: string;
  actualMinor: number;
  allocatedMinor: number;
  currency: string;
}) {
  const pct = percentFloor(actualMinor, allocatedMinor);
  const spent = formatMoney(actualMinor, currency, locale);
  const total = formatMoney(allocatedMinor, currency, locale);
  return (
    <Card surface="ivory" testID="global-budget-card">
      <View className="flex-row items-center" style={{ gap: spacing.grid }}>
        <View className="flex-1">
          <AppText variant="label" tone="dark">
            <AppText variant="labelEmphasis" tone="dark">
              Travel Budget
            </AppText>{' '}
            (All Trips)
          </AppText>
          <AppText variant="figureCompact" tone="dark">
            {spent}{' '}
            <AppText variant="label" tone="dark">
              / {total}
            </AppText>
          </AppText>
        </View>
        <ProgressRing
          size={provisional.ring.compactSize}
          value={allocatedMinor > 0 ? actualMinor / allocatedMinor : 0}
          label={`${pct}%`}
          caption="Spent"
          accessibilityLabel={`Travel budget, all trips: ${spent} spent of ${total}, ${pct} percent`}
        />
      </View>
    </Card>
  );
}
