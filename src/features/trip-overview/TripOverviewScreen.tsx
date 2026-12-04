import type { LucideIcon } from 'lucide-react-native';
import { Image, View, type ImageSourcePropType } from 'react-native';

import {
  AppText,
  Card,
  Divider,
  COMING_SOON,
  comingSoonLabel,
  Icon,
  IconButton,
  IconWell,
  InsightBanner,
  MissingImageArea,
  PressableOpacity,
  ProgressBar,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedFilter,
  StatusPill,
  TitleBlock,
  type FilterOption,
} from '@/components/ui';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  BookText,
  Calendar,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  CloudSun,
  Ellipsis,
  Layers2,
  MapPin,
  Plane,
  Sparkles,
  UserRoundPlus,
  UsersRound,
} from '@/components/ui/icons';
import { formatMoney, percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

type TripSectionKey = 'overview' | 'itinerary' | 'budget' | 'travellers' | 'documents';

/** In-trip selector (Overview/Itinerary/Budget/Travellers/Documents): distinct from global bottom
 * navigation. Overview is this screen; Itinerary, Budget and Documents open their own screens (back
 * returns here); Travellers is "Coming soon" (user decision 2026-12-04). */
const TRIP_SECTIONS: readonly FilterOption<TripSectionKey>[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'budget', label: 'Budget' },
  { key: 'travellers', label: 'Travellers', unavailable: true }, // no member list yet
  { key: 'documents', label: 'Documents' },
];

/** Status pill treatment chosen by the data source (status rules are defined in F7). */
export type TripOverviewStatus = { label: string; tone: 'emphasis' | 'muted' };

export type TripEssentials = {
  itinerary: { activityCount: number };
  budget: { actualMinor: number; allocatedMinor: number; currency: string };
  travellers: { memberCount: number };
  documents: { itemCount: number };
};

export type TripChecklist = { completed: number; total: number };

export type TripWeather = { tempC: number; location: string };

export type TripOverviewScreenProps = {
  locale: string;
  destination: string;
  /** Optional approved destination image; the Trip Overview fixture uses a prototype-only crop. */
  heroImageSource?: ImageSourcePropType;
  /** Display string, e.g. "Jun 10 – Jun 20". */
  dateRange: string;
  /** Display string, e.g. "10 Days". Null when a duration can't be computed (one or both dates
   * missing — dates are optional, 2026-11-28); the separator and label are both omitted. */
  durationLabel: string | null;
  status: TripOverviewStatus;
  essentials: TripEssentials;
  checklist: TripChecklist | null;
  weather: TripWeather | null;
  /** Plan B content for the trip (no recommendation logic in this scope). */
  planB: { title: string; body: string } | null;
  /** Back navigation (wired). */
  onBack: () => void;
  /** Add Flight / Add Stay / Add Activity quick actions; Stay is the `hotel` activity kind. */
  onAddActivity?: (kind: 'flight' | 'hotel' | 'activity') => void;
  /** The Itinerary essentials card. */
  onOpenItinerary?: () => void;
  /** The Budget essentials card. */
  onOpenBudget?: () => void;
  /** The checklist card. */
  onOpenChecklist?: () => void;
  /** The Documents card. */
  onOpenDocuments?: () => void;
  /** Invite Traveller quick action. */
  onInvite?: () => void;
  /** The header's "…" button, which opens Edit trip. Passed for the trip's owner only. */
  onEditTrip?: () => void;
};

/**
 * Trip Overview. Layout follows docs/design/mobile/references/02-trip-overview/approved-trip-overview.png.
 * Each callback wires its control (Add Flight/Stay/Activity, Invite Traveller, and the Itinerary,
 * Budget, checklist and Documents cards, and the in-trip selector); without one a control stays
 * presentational. The "…" button opens Edit trip for the owner.
 * "Coming soon": "…" for other travellers, the Travellers card and selector entry, and the Plan B
 * arrow (user decisions 2026-12-03/04). Weather has no source yet, so live trips show none.
 * The sample Switzerland hero uses a prototype-only crop from
 * the approved screenshot; other trips without an image continue to show the missing-image surface.
 */
export function TripOverviewScreen({
  locale,
  destination,
  heroImageSource,
  dateRange,
  durationLabel,
  status,
  essentials,
  checklist,
  weather,
  planB,
  onBack,
  onAddActivity,
  onOpenItinerary,
  onOpenBudget,
  onOpenChecklist,
  onOpenDocuments,
  onInvite,
  onEditTrip,
}: TripOverviewScreenProps) {
  const fmt = (minor: number) => formatMoney(minor, essentials.budget.currency, locale);

  return (
    <Screen
      testID="trip-overview-screen"
      header={
        <ScreenHeader
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="trip-overview-back" />}
          right={
            onEditTrip ? (
              <IconButton icon={Ellipsis} accessibilityLabel="Edit trip" onPress={onEditTrip} testID="more-actions" />
            ) : (
              <IconButton icon={Ellipsis} accessibilityLabel="More actions" unavailable testID="more-actions" />
            )
          }
        />
      }>
      <TitleBlock title="Trip Overview" subtitle={`Everything for your ${destination} trip`} />

      <TripHero destination={destination} heroImageSource={heroImageSource} dateRange={dateRange} durationLabel={durationLabel} status={status} />

      <SegmentedFilter
        options={TRIP_SECTIONS}
        value="overview"
        onChange={
          onOpenItinerary || onOpenBudget || onOpenDocuments
            ? (key) => ({ overview: undefined, itinerary: onOpenItinerary, budget: onOpenBudget, travellers: undefined, documents: onOpenDocuments })[key]?.()
            : undefined
        }
        accessibilityLabel="Trip sections"
      />

      <View className="flex-row" style={{ gap: provisional.shortcutTile.gap }}>
        <QuickActionTile icon={Plane} label="Add Flight" testID="quick-action-flight" onPress={onAddActivity && (() => onAddActivity('flight'))} />
        <QuickActionTile icon={BedDouble} label="Add Stay" testID="quick-action-stay" onPress={onAddActivity && (() => onAddActivity('hotel'))} />
        <QuickActionTile icon={MapPin} label="Add Activity" testID="quick-action-activity" onPress={onAddActivity && (() => onAddActivity('activity'))} />
        <QuickActionTile icon={UserRoundPlus} label="Invite Traveller" testID="quick-action-invite" onPress={onInvite} />
      </View>

      <View style={{ gap: spacing.grid }}>
        <SectionHeader title="Trip Essentials" />
        <View className="flex-row" style={{ gap: spacing.grid }}>
          <EssentialCard
            icon={Calendar}
            title="Itinerary"
            value={`${essentials.itinerary.activityCount} Activities`}
            testID="essential-itinerary"
            onPress={onOpenItinerary}
          />
          <EssentialCard
            icon={Layers2}
            title="Budget"
            value={`${fmt(essentials.budget.actualMinor)} / ${fmt(essentials.budget.allocatedMinor)}`}
            testID="essential-budget"
            onPress={onOpenBudget}
          />
        </View>
        <View className="flex-row" style={{ gap: spacing.grid }}>
          <EssentialCard
            icon={UsersRound}
            title="Travellers"
            value={`${essentials.travellers.memberCount} Members`}
            testID="essential-travellers"
            unavailable
          />
          <EssentialCard
            icon={BookText}
            title="Documents"
            value={`${essentials.documents.itemCount} Items`}
            testID="essential-documents"
            onPress={onOpenDocuments}
          />
        </View>
      </View>

      {checklist ? <ChecklistWeatherCard checklist={checklist} weather={weather} onOpen={onOpenChecklist} /> : null}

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

function TripHero({
  destination,
  heroImageSource,
  dateRange,
  durationLabel,
  status,
}: {
  destination: string;
  heroImageSource?: ImageSourcePropType;
  dateRange: string;
  durationLabel: string | null;
  status: TripOverviewStatus;
}) {
  return (
    <View testID="trip-overview-hero" className="overflow-hidden rounded-card" style={{ height: provisional.tripOverviewHeroHeight }}>
      {heroImageSource ? (
        <Image
          source={heroImageSource}
          resizeMode="cover"
          accessibilityLabel={`${destination} destination photo`}
          testID="trip-overview-hero-photo"
          className="absolute inset-0"
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <MissingImageArea
          description={`${destination} destination photo`}
          testID="trip-overview-hero-photo-missing"
          className="absolute inset-0"
        />
      )}
      <View className="flex-1 justify-end" style={{ padding: provisional.cardPadding, gap: spacing.grid }}>
        <AppText variant="heroHeading">{destination}</AppText>
        <View className="flex-row items-center justify-between" style={{ gap: spacing.grid }}>
          <View className="flex-1 flex-row items-center" style={{ gap: spacing.grid }}>
            <Icon icon={CalendarDays} size={provisional.icon.smallSize} />
            <AppText variant="label">
              {dateRange}
              {durationLabel ? ` · ${durationLabel}` : ''}
            </AppText>
          </View>
          <StatusPill label={status.label} tone={status.tone} />
        </View>
      </View>
    </View>
  );
}

/** Shown on controls whose feature isn't built yet (user decision 2026-12-03: dim + "Coming soon"). */

function QuickActionTile({
  icon,
  label,
  testID,
  onPress,
  unavailable = false,
}: {
  icon: LucideIcon;
  label: string;
  testID?: string;
  /** Without one the tile is presentational (PressableOpacity renders a plain View). */
  onPress?: () => void;
  unavailable?: boolean;
}) {
  const content = (
    <>
      <Icon icon={icon} tone="darkText" size={provisional.tripOverviewQuickAction.iconSize} />
      <AppText variant="tripOverviewActionLabel" tone="dark" numberOfLines={1} className="text-center">
        {label}
      </AppText>
      {unavailable ? (
        <AppText variant="caption" tone="dark" numberOfLines={1} className="text-center" testID={testID ? `${testID}-coming-soon` : undefined}>
          {COMING_SOON}
        </AppText>
      ) : null}
    </>
  );
  const className = 'min-h-touch flex-1 items-center justify-center rounded-card bg-ivory-primary';
  const layout = {
    paddingHorizontal: provisional.tripOverviewQuickAction.paddingHorizontal,
    paddingVertical: provisional.tripOverviewQuickAction.paddingVertical,
    gap: spacing.grid / 2,
  };

  if (unavailable) {
    return (
      <View
        accessible
        accessibilityLabel={comingSoonLabel(label)}
        accessibilityState={{ disabled: true }}
        testID={testID}
        className={className}
        style={[layout, { opacity: provisional.unavailableOpacity }]}>
        {content}
      </View>
    );
  }

  return (
    <PressableOpacity onPress={onPress} accessibilityLabel={label} testID={testID} className={className} style={layout}>
      {content}
    </PressableOpacity>
  );
}

function EssentialCard({
  icon,
  title,
  value,
  testID,
  onPress,
  unavailable = false,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  testID?: string;
  onPress?: () => void;
  unavailable?: boolean;
}) {
  return (
    <Card
      surface="dark"
      onPress={unavailable ? undefined : onPress}
      accessibilityLabel={onPress && !unavailable ? `${title}: ${value}` : undefined}
      className="flex-1"
      style={{ padding: provisional.tripEssentials.padding, minHeight: 64, opacity: unavailable ? provisional.unavailableOpacity : 1 }}
      testID={testID}>
      <View className="flex-row items-center" style={{ gap: spacing.grid }}>
        <IconWell icon={icon} surface="onDark" size={provisional.tripEssentials.iconWellSize} iconSize={provisional.tripEssentials.iconSize} />
        <View className="flex-1" style={{ minWidth: 0 }}>
          <AppText variant="tripEssentialTitle" numberOfLines={1}>{title}</AppText>
          <AppText variant="tripEssentialValue" numberOfLines={2}>{value}</AppText>
          {unavailable ? (
            <AppText variant="caption" tone="secondary" numberOfLines={1} testID={testID ? `${testID}-coming-soon` : undefined}>
              {COMING_SOON}
            </AppText>
          ) : null}
        </View>
        {/* The chevron implies the card opens something, so it's dropped while there's nothing to open. */}
        {unavailable ? null : <Icon icon={ChevronRight} size={provisional.tripEssentials.iconSize} />}
      </View>
    </Card>
  );
}

function ChecklistWeatherCard({
  checklist,
  weather,
  onOpen,
}: {
  checklist: TripChecklist;
  weather: TripWeather | null;
  onOpen?: () => void;
}) {
  const pct = percentFloor(checklist.completed, checklist.total);
  return (
    <Card
      surface="dark"
      onPress={onOpen}
      accessibilityLabel={onOpen ? `Trip checklist: ${checklist.completed} of ${checklist.total} completed` : undefined}
      testID="trip-checklist-card">
      <View className="flex-row items-center" style={{ gap: spacing.grid }}>
        <IconWell icon={ClipboardCheck} surface="onDark" />
        <View className="flex-1" style={{ gap: spacing.grid / 2 }}>
          <AppText variant="cardHeading">Trip Checklist</AppText>
          {checklist.total > 0 ? (
            <>
              <AppText variant="caption">
                {checklist.completed} of {checklist.total} completed
              </AppText>
              <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                <View className="flex-1">
                  <ProgressBar
                    value={checklist.completed / checklist.total}
                    accessibilityLabel={`Trip checklist: ${checklist.completed} of ${checklist.total} completed, ${pct} percent`}
                  />
                </View>
                <AppText variant="label">{pct}%</AppText>
              </View>
            </>
          ) : (
            <AppText variant="caption" tone="secondary" testID="trip-checklist-empty">
              Nothing on the checklist yet.
            </AppText>
          )}
        </View>
        {weather ? (
          <>
            <Divider orientation="vertical" surface="onDark" />
            <View className="items-center" style={{ gap: spacing.grid / 2 }} testID="trip-weather">
              <Icon icon={CloudSun} />
              <AppText variant="figureCompact">{weather.tempC}°C</AppText>
              <AppText variant="caption" tone="secondary">
                {weather.location}
              </AppText>
            </View>
            <Icon icon={ChevronRight} />
          </>
        ) : null}
      </View>
    </Card>
  );
}
