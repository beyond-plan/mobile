import { View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ActionCircle,
  AppText,
  Card,
  Divider,
  Icon,
  IconButton,
  InsightBanner,
  ListRow,
  MissingImageArea,
  PhotoSurface,
  Screen,
  SectionHeader,
  StatusPill,
} from '@/components/ui';
import {
  ArrowLeft,
  BedDouble,
  BookText,
  Images,
  ListChecks,
  Phone,
  Calendar,
  CalendarDays,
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

/** Status pill treatment chosen by the data source (status rules are defined in F7). */
export type TripOverviewStatus = { label: string; tone: 'emphasis' | 'muted' };

export type TripEssentials = {
  itinerary: { activityCount: number };
  budget: { actualMinor: number; allocatedMinor: number; currency: string };
  travellers: { memberCount: number };
  documents: { itemCount: number };
  photos: { albumCount: number };
};

export type TripChecklist = { completed: number; total: number };

export type TripWeather = { tempC: number; location: string };

export type TripOverviewScreenProps = {
  locale: string;
  destination: string;
  /** Optional approved destination image; the Trip Overview fixture uses a prototype-only crop. */
  heroImageSource?: ImageSourcePropType;
  /** What the image shows, if it isn't "<destination> destination photo". */
  heroImageLabel?: string;
  /** Display string, e.g. "Jun 10 – Jun 20". */
  dateRange: string;
  /** Display string, e.g. "10 Days". Null when a duration can't be computed (one or both dates
   * missing — dates are optional, 2026-11-28); the separator and label are both omitted. */
  durationLabel: string | null;
  status: TripOverviewStatus;
  /** The trip is over: the hero photo stays black and white. */
  past?: boolean;
  essentials: TripEssentials;
  checklist: TripChecklist | null;
  weather: TripWeather | null;
  /** Plan B content for the trip (no recommendation logic in this scope). */
  planB: { title: string; body: string } | null;
  /** Back navigation (wired). */
  onBack: () => void;
  /** Add Flight / Add Stay / Add Activity quick actions; Stay is the `hotel` activity kind. */
  onAddActivity?: (kind: 'flight' | 'hotel' | 'activity') => void;
  /** The Itinerary row. */
  onOpenItinerary?: () => void;
  /** The Budget row. */
  onOpenBudget?: () => void;
  /** The checklist row. */
  onOpenChecklist?: () => void;
  /** The Documents row. */
  onOpenDocuments?: () => void;
  onOpenPhotos?: () => void;
  /** Opens the trip's polls. */
  onOpenPolls?: () => void;
  /** Opens the emergency card with this trip's local numbers. */
  onOpenEmergencyCard?: () => void;
  /** The Travellers row. */
  onOpenTravellers?: () => void;
  /** Invite Traveller quick action. */
  onInvite?: () => void;
  /** The header's "…" button, which opens Edit trip. Passed for the trip's owner only. */
  onEditTrip?: () => void;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Trip Overview, redesigned 2026-12-05 (user decision "elevated redesign"; replaces the approved
 * reference): the destination photo runs to the top of the screen, then four round actions and one
 * list of everything in the trip. The five-tab strip is gone; the list does its job. The "…" button
 * opens Edit trip and is only there for the owner. Weather has no source yet, so live trips show none.
 */
export function TripOverviewScreen({
  locale,
  destination,
  heroImageSource,
  heroImageLabel,
  dateRange,
  durationLabel,
  status,
  past,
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
  onOpenPhotos,
  onOpenPolls,
  onOpenEmergencyCard,
  onOpenTravellers,
  onInvite,
  onEditTrip,
}: TripOverviewScreenProps) {
  const insets = useSafeAreaInsets();
  const { actualMinor, allocatedMinor, currency } = essentials.budget;
  const fmt = (minor: number) => formatMoney(minor, currency, locale);
  const over = allocatedMinor > 0 && actualMinor > allocatedMinor;
  const done = checklist ? percentFloor(checklist.completed, checklist.total) : 0;

  const heading = (
    <View className="flex-1 justify-between" style={{ padding: spacing.screenMargin, paddingTop: insets.top + spacing.grid }}>
      <View className="flex-row justify-between">
        <IconButton icon={ArrowLeft} variant="floating" accessibilityLabel="Back" onPress={onBack} testID="trip-overview-back" />
        {onEditTrip ? <IconButton icon={Ellipsis} variant="floating" accessibilityLabel="Edit trip" onPress={onEditTrip} testID="more-actions" /> : null}
      </View>
      <View style={{ gap: spacing.grid }}>
        <StatusPill label={status.label} tone={status.tone} />
        <AppText variant="display" accessibilityRole="header">
          {destination}
        </AppText>
        <View className="flex-row items-center justify-between" style={{ gap: provisional.layout.group }}>
          <View className="flex-1 flex-row items-center" style={{ gap: spacing.grid }}>
            <Icon icon={CalendarDays} size={provisional.icon.smallSize} />
            <AppText variant="label">
              {dateRange}
              {durationLabel ? ` · ${durationLabel}` : ''}
            </AppText>
          </View>
          {weather ? (
            <View className="flex-row items-center" style={{ gap: spacing.grid }} accessible accessibilityLabel={`${weather.tempC} degrees in ${weather.location}`}>
              <Icon icon={CloudSun} size={20} />
              <View>
                <AppText variant="labelEmphasis">{weather.tempC}°C</AppText>
                <AppText variant="caption">{weather.location}</AppText>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <Screen testID="trip-overview-screen" edgeToEdge sectionGap={provisional.layout.section}>
      {heroImageSource ? (
        <PhotoSurface
          testID="trip-overview-hero"
          source={heroImageSource}
          imageLabel={heroImageLabel ?? `${destination} destination photo`}
          imageTestID="trip-overview-hero-photo"
          height={provisional.hero.trip}
          rounded={false}
          grayscale={past === true}
          blendIntoBackground>
          {heading}
        </PhotoSurface>
      ) : (
        <View testID="trip-overview-hero" style={{ height: provisional.hero.trip }}>
          <MissingImageArea description={`${destination} destination photo`} testID="trip-overview-hero-photo-missing" className="absolute inset-0" />
          {heading}
        </View>
      )}

      <View className="px-screen" style={{ gap: provisional.layout.section }}>
        <View className="flex-row" style={{ gap: spacing.grid }}>
          <ActionCircle icon={Plane} label="Add Flight" testID="quick-action-flight" onPress={onAddActivity && (() => onAddActivity('flight'))} />
          <ActionCircle icon={BedDouble} label="Add Stay" testID="quick-action-stay" onPress={onAddActivity && (() => onAddActivity('hotel'))} />
          <ActionCircle icon={MapPin} label="Add Activity" testID="quick-action-activity" onPress={onAddActivity && (() => onAddActivity('activity'))} />
          <ActionCircle icon={UserRoundPlus} label="Invite" spokenLabel="Invite Traveller" testID="quick-action-invite" onPress={onInvite} />
        </View>

        <View style={{ gap: provisional.layout.group }}>
          <SectionHeader title="Trip Essentials" />
          <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
            <ListRow icon={Calendar} title="Itinerary" detail={plural(essentials.itinerary.activityCount, 'activity', 'activities')} testID="essential-itinerary" onPress={onOpenItinerary} />
            <Divider />
            <ListRow
              icon={Layers2}
              title="Budget"
              detail={`${fmt(actualMinor)} / ${fmt(allocatedMinor)}`}
              progress={allocatedMinor > 0 ? { value: actualMinor / allocatedMinor, label: `${percentFloor(actualMinor, allocatedMinor)}%`, over } : undefined}
              testID="essential-budget"
              onPress={onOpenBudget}
            />
            {checklist ? (
              <>
                <Divider />
                <ListRow
                  icon={ClipboardCheck}
                  title="Checklist"
                  detail={checklist.total === 0 ? 'Nothing on the checklist yet.' : `${checklist.completed} of ${checklist.total} completed`}
                  progress={checklist.total > 0 ? { value: checklist.completed / checklist.total, label: `${done}%` } : undefined}
                  testID="trip-checklist-card"
                  onPress={onOpenChecklist}
                />
              </>
            ) : null}
            <Divider />
            <ListRow icon={UsersRound} title="Travellers" detail={plural(essentials.travellers.memberCount, 'traveller')} testID="essential-travellers" onPress={onOpenTravellers} />
            <Divider />
            <ListRow icon={BookText} title="Documents" detail={plural(essentials.documents.itemCount, 'document')} testID="essential-documents" onPress={onOpenDocuments} />
            <Divider />
            <ListRow icon={Images} title="Photos" detail={essentials.photos.albumCount === 0 ? "Share an album with the group" : plural(essentials.photos.albumCount, "album")} testID="essential-photos" onPress={onOpenPhotos} />
            {onOpenPolls ? (
              <>
                <Divider />
                <ListRow icon={ListChecks} title="Polls" detail="Ask the group to decide" testID="essential-polls" onPress={onOpenPolls} />
              </>
            ) : null}
            {onOpenEmergencyCard ? (
              <>
                <Divider />
                <ListRow icon={Phone} title="Emergency card" detail="Local numbers and your contact" testID="essential-emergency" onPress={onOpenEmergencyCard} />
              </>
            ) : null}
          </Card>
        </View>

        {planB ? <InsightBanner testID="plan-b-banner" icon={Sparkles} title={planB.title} body={planB.body} /> : null}
      </View>
    </Screen>
  );
}
