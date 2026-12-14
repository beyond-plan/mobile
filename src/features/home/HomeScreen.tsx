import { ScrollView, View } from 'react-native';

import {
  ActionCircle,
  AppText,
  Avatar,
  Button,
  Card,
  Icon,
  IconButton,
  PhotoSurface,
  PressableOpacity,
  ProgressBar,
  Screen,
  SectionHeader,
  StatusPill,
  Wordmark,
} from '@/components/ui';
import { ArrowRight, BookText, CalendarDays, Plane, Wallet } from '@/components/ui/icons';
import { destinationPhoto, GENERAL_TRAVEL_PHOTO } from '@/lib/destinationPhotos';
import { excludedTripsNote, formatMoney, percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

/** Status pill treatment chosen by the data source (status rules are defined in F7). */
export type StatusDisplay = { label: string; tone: 'emphasis' | 'muted' };

export type HomeTrip = {
  id: string;
  destination: string;
  /** The name to show when the trip has several stops (e.g. Vietnam); the destination still picks the photo. */
  title?: string;
  /** Display string, e.g. "Jun 10 – Jun 20" (date formatting is owned by the data layer). */
  dateRange: string;
  status: StatusDisplay;
  /** The trip is over: its photo stays black and white. Absent for trips that are coming up or under way. */
  past?: boolean;
};

export type HomeNextTrip = {
  id: string;
  destination: string;
  /** The name to show when the trip has several stops (e.g. Vietnam); the destination still picks the photo. */
  title?: string;
  dateRange: string;
  /** Display string, e.g. "10 Days". Null when a duration can't be computed (one or both dates
   * missing — dates are optional, 2026-11-28) — the separator and label are both omitted, not shown
   * as blank/zero. */
  durationLabel: string | null;
  /** e.g. "In 12 days" or "Happening now"; omitted when there is no start date. */
  countdownLabel?: string;
};

export type HomeScreenProps = {
  /** Locale for money formatting. */
  locale: string;
  greetingName: string;
  /** The signed-in person's photo; initials are shown without one. */
  avatarUrl?: string | null;
  upcomingTripCount: number;
  nextTrip: HomeNextTrip | null;
  trips: readonly HomeTrip[];
  /** Global Travel Budget: spent / total (Actual ÷ Allocated), per the approved Home reference. */
  globalBudget: { actualMinor: number; allocatedMinor: number; currency: string; /** Trips left out of the total. */ otherCurrencyTrips?: number } | null;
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
  /** Photo or initials in the top bar → the Profile tab. */
  onOpenProfile?: () => void;
  /** "Join with an invite link" on the empty Home. */
  onJoinTrip?: () => void;
};

/**
 * Home, redesigned 2026-12-05 (user decision "elevated redesign"; replaces the approved Home
 * reference): greeting, a large photo of the next trip, four round actions, a sideways row of trip
 * photos and the budget across trips. A control without its callback is presentational.
 * Sections with nothing to show are left out.
 */
export function HomeScreen({
  locale,
  greetingName,
  avatarUrl = null,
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
  onOpenProfile,
  onJoinTrip,
}: HomeScreenProps) {
  const empty = trips.length === 0 && !nextTrip;
  return (
    <Screen
      testID="home-screen"
      sectionGap={provisional.layout.section}
      header={
        <View className="min-h-touch flex-row items-center justify-between">
          <Wordmark />
          <PressableOpacity onPress={onOpenProfile} accessibilityLabel="Your profile" testID="home-profile" className="min-h-touch min-w-touch items-end justify-center">
            <Avatar name={greetingName} photoUrl={avatarUrl} size={provisional.avatar.barSize} testID="home-avatar" />
          </PressableOpacity>
        </View>
      }>
      <View style={{ gap: provisional.layout.group }}>
        <View style={{ paddingTop: spacing.grid }}>
          <AppText variant="overline" tone="secondary">
            {empty ? 'Welcome' : `${upcomingTripCount} upcoming ${upcomingTripCount === 1 ? 'trip' : 'trips'}`}
          </AppText>
          <AppText variant="display" accessibilityRole="header">
            Hi {greetingName},
          </AppText>
        </View>
        {empty ? <EmptyHomeCard onPlan={onPlanTrip} onJoin={onJoinTrip} /> : null}
        {nextTrip ? <NextTripCard trip={nextTrip} onOpen={onOpenTrip ? () => onOpenTrip(nextTrip.id) : undefined} /> : null}
      </View>

      {empty ? null : (
      <View className="flex-row" style={{ gap: spacing.grid }}>
        <ActionCircle icon={Plane} label="Plan a Trip" testID="shortcut-plan" onPress={onPlanTrip} />
        <ActionCircle
          icon={CalendarDays}
          label="Itinerary"
          testID="shortcut-itinerary"
          onPress={nextTrip && onOpenItinerary ? () => onOpenItinerary(nextTrip.id) : undefined}
        />
        <ActionCircle icon={Wallet} label="Expenses" testID="shortcut-expenses" onPress={onOpenBudget} />
        <ActionCircle
          icon={BookText}
          label="Documents"
          testID="shortcut-documents"
          onPress={nextTrip && onOpenDocuments ? () => onOpenDocuments(nextTrip.id) : undefined}
        />
      </View>
      )}

      {trips.length > 0 ? (
        <View style={{ gap: provisional.layout.group }}>
          <SectionHeader title="Your Trips" actionLabel="View All" onAction={onViewAllTrips} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -spacing.screenMargin }}
            contentContainerStyle={{ paddingHorizontal: spacing.screenMargin, gap: provisional.layout.group }}>
            {trips.map((t) => (
              <TripPhotoCard key={t.id} trip={t} onOpen={onOpenTrip ? () => onOpenTrip(t.id) : undefined} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {globalBudget ? <GlobalBudgetCard locale={locale} {...globalBudget} /> : null}
    </Screen>
  );
}

/** Home before any trip exists: an invitation to plan the first one. */
function EmptyHomeCard({ onPlan, onJoin }: { onPlan?: () => void; onJoin?: () => void }) {
  return (
    <PhotoSurface source={GENERAL_TRAVEL_PHOTO} imageLabel="Aeroplane wing above the clouds" height={provisional.hero.empty} testID="home-empty">
      <View className="flex-1 justify-end" style={{ padding: spacing.screenMargin, gap: provisional.layout.group }}>
        <View>
          <AppText variant="overline" tone="ivory">
            Where to next?
          </AppText>
          <AppText variant="title">Plan your first trip</AppText>
        </View>
        <Button label="Plan a trip" onPress={onPlan} testID="home-empty-plan" />
        {onJoin ? (
          <AppText variant="labelEmphasis" tone="ivory" onPress={onJoin} accessibilityRole="button" className="text-center" testID="home-empty-join">
            Join a trip with an invite link
          </AppText>
        ) : null}
      </View>
    </PhotoSurface>
  );
}

function NextTripCard({ trip, onOpen }: { trip: HomeNextTrip; onOpen?: () => void }) {
  const photo = destinationPhoto(trip.destination);
  return (
    <PhotoSurface testID="next-trip-card" source={photo.source} imageLabel={photo.label} imageTestID="next-trip-photo" height={provisional.hero.home} >
      <View className="flex-1 justify-between" style={{ padding: spacing.screenMargin }}>
        <StatusPill label={trip.countdownLabel ?? 'Next trip'} tone="emphasis" />
        <View className="flex-row items-end" style={{ gap: provisional.layout.group }}>
          <View className="flex-1" style={{ gap: spacing.grid / 2 }}>
            <AppText variant="overline" tone="ivory">
              Next trip
            </AppText>
            <AppText variant="display">{trip.title ?? trip.destination}</AppText>
            <View className="flex-row items-center" style={{ gap: spacing.grid }}>
              <Icon icon={CalendarDays} size={provisional.icon.smallSize} />
              <AppText variant="label">
                {trip.dateRange}
                {trip.durationLabel ? ` · ${trip.durationLabel}` : ''}
              </AppText>
            </View>
          </View>
          <IconButton icon={ArrowRight} variant="ivory" accessibilityLabel={`${trip.title ?? trip.destination} trip details`} onPress={onOpen} testID="next-trip-open" />
        </View>
      </View>
    </PhotoSurface>
  );
}

function TripPhotoCard({ trip, onOpen }: { trip: HomeTrip; onOpen?: () => void }) {
  const photo = destinationPhoto(trip.destination);
  return (
    <PressableOpacity
      onPress={onOpen}
      accessibilityLabel={`${trip.title ?? trip.destination}, ${trip.dateRange}, ${trip.status.label}`}
      testID={`home-trip-open-${trip.id}`}
      className="min-h-touch">
      <View testID={`home-trip-${trip.id}`}>
        <PhotoSurface
          source={photo.source}
          imageLabel={photo.general ? photo.label : `${trip.destination} thumbnail`}
          imageTestID={`home-trip-thumb-${trip.id}`}
          width={provisional.hero.cardWidth}
          height={provisional.hero.cardHeight}
          grayscale={trip.past === true}>
          <View className="flex-1 justify-between" style={{ padding: provisional.layout.group }}>
            <StatusPill label={trip.status.label} tone={trip.status.tone} />
            <View>
              <AppText variant="heading" numberOfLines={2}>
                {trip.title ?? trip.destination}
              </AppText>
              <AppText variant="caption">{trip.dateRange}</AppText>
            </View>
          </View>
        </PhotoSurface>
      </View>
    </PressableOpacity>
  );
}

function GlobalBudgetCard({
  locale,
  actualMinor,
  allocatedMinor,
  currency,
  otherCurrencyTrips,
}: {
  locale: string;
  actualMinor: number;
  allocatedMinor: number;
  currency: string;
  otherCurrencyTrips?: number;
}) {
  const pct = percentFloor(actualMinor, allocatedMinor);
  const spent = formatMoney(actualMinor, currency, locale);
  const total = formatMoney(allocatedMinor, currency, locale);
  const over = allocatedMinor > 0 && actualMinor > allocatedMinor;
  return (
    <Card surface="dark" testID="global-budget-card" style={{ padding: spacing.screenMargin }}>
      <View style={{ gap: provisional.layout.group }}>
        <AppText variant="overline" tone="secondary">
          Travel budget, all trips
        </AppText>
        <View className="flex-row items-end justify-between" style={{ gap: provisional.layout.group }}>
          <View className="flex-1">
            <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>
              {spent}
            </AppText>
            <AppText variant="label" tone="secondary">
              spent of {total}
            </AppText>
          </View>
          <AppText variant="title" tone={over ? 'negative' : 'ivory'}>
            {pct}%
          </AppText>
        </View>
        <ProgressBar
          value={allocatedMinor > 0 ? actualMinor / allocatedMinor : 0}
          tone={over ? 'negative' : 'ivory'}
          accessibilityLabel={`Travel budget, all trips: ${spent} spent of ${total}, ${pct} percent`}
        />
        {otherCurrencyTrips ? (
          <AppText variant="caption" tone="secondary" testID="global-budget-excluded">
            {excludedTripsNote(otherCurrencyTrips)}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}
