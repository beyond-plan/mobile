import { View } from "react-native";

import {
  AnnouncedText,
  AppText,
  Button,
  Card,
  Divider,
  EmptyState,
  IconButton,
  PhotoSurface,
  PressableOpacity,
  Screen,
  ScreenHeader,
  SectionHeader,
  TitleBlock,
} from "@/components/ui";
import { ArrowLeft, MapPin } from "@/components/ui/icons";
import {
  stampsSummary,
  type CountryStamp,
  type TrailStamps,
  type UpNext,
} from "@/data/trailStamps";
import { Placeholders } from "@/features/common/RouteStatusScreens";
import { destinationPhoto } from "@/lib/destinationPhotos";
import { provisional } from "@/theme/provisional";
import { spacing } from "@/theme/tokens";

export type TrailStampsScreenProps = {
  /** null while loading. */
  data: TrailStamps | null;
  errorMessage: string | null;
  onRetry: () => void;
  onBack: () => void;
  /** A country card opens its trips: the trip itself when there is one, the Trips tab when there are several. */
  onOpenCountry?: (tripIds: readonly string[]) => void;
  onOpenTrip?: (tripId: string) => void;
  /** "Add a place I've been". */
  onAddPlace?: () => void;
  /** Removes a place added by hand; nothing else about the page changes. */
  onRemovePlace?: (placeId: string) => void;
  removingPlaceId?: string | null;
  /** Shown above the list when a place couldn't be removed. */
  removeError?: string | null;
};

/**
 * Trail Stamps: one card per country travelled, most recent first, then "Up next" for trips still ahead. Private to the
 * person. No approved design (sketch in docs/product/trip-stops-and-trail-stamps-scope.md): the Trips list card style
 * (colour photo, text on the fade) with a flag and the year added. Flags are emoji, so they need no artwork.
 */
export function TrailStampsScreen({
  data,
  errorMessage,
  onRetry,
  onBack,
  onOpenCountry,
  onOpenTrip,
  onAddPlace,
  onRemovePlace,
  removingPlaceId,
  removeError,
}: TrailStampsScreenProps) {
  const loading = data === null && !errorMessage;
  const empty = data !== null && data.stamps.length === 0;
  const subtitle =
    data && data.stamps.length > 0
      ? `${stampsSummary(data)}${data.percentOfWorld ? ` · ${data.percentOfWorld}% of the world` : ""}`
      : undefined;

  return (
    <Screen
      testID="trail-stamps-screen"
      growContent={!!errorMessage}
      footer={
        data && onAddPlace ? (
          <Button
            label="Add a place I've been"
            onPress={onAddPlace}
            testID="trail-stamps-add"
          />
        ) : undefined
      }
      header={
        <ScreenHeader
          left={
            <IconButton
              icon={ArrowLeft}
              accessibilityLabel="Back"
              onPress={onBack}
              testID="trail-stamps-back"
            />
          }
        />
      }
    >
      <TitleBlock title="Trail Stamps" subtitle={subtitle} />

      {errorMessage ? (
        <View
          className="flex-1 items-center justify-center"
          style={{ gap: provisional.layout.group }}
        >
          <AnnouncedText
            variant="body"
            tone="secondary"
            className="text-center"
            testID="trail-stamps-error"
          >
            {errorMessage}
          </AnnouncedText>
          <Button
            label="Retry"
            variant="dark"
            onPress={onRetry}
            testID="trail-stamps-retry"
          />
        </View>
      ) : loading ? (
        <View style={{ gap: spacing.grid }}>
          <AppText
            variant="label"
            tone="secondary"
            testID="trail-stamps-loading"
          >
            Loading…
          </AppText>
          <Placeholders />
        </View>
      ) : (
        <>
          {empty ? (
            <View testID="trail-stamps-empty">
              <EmptyState
                icon={MapPin}
                title="No stamps yet"
                body="Each country you travel to gets a stamp here once the trip is over."
              />
            </View>
          ) : (
            <View style={{ gap: provisional.layout.group }}>
              {data!.stamps.map((s) => (
                <StampCard
                  key={s.country}
                  stamp={s}
                  onPress={
                    onOpenCountry && s.tripIds.length > 0
                      ? () => onOpenCountry(s.tripIds)
                      : undefined
                  }
                />
              ))}
            </View>
          )}

          {data!.added.length > 0 ? (
            <View style={{ gap: spacing.grid }} testID="trail-stamps-added">
              <SectionHeader title="Places you added" />
              {removeError ? (
                <AnnouncedText
                  variant="caption"
                  tone="negative"
                  testID="trail-stamps-remove-error"
                >
                  {removeError}
                </AnnouncedText>
              ) : null}
              <Card surface="dark" style={{ paddingVertical: spacing.grid }}>
                {data!.added.map((place, index) => (
                  <View key={place.id}>
                    {index > 0 ? <Divider /> : null}
                    <View
                      className="min-h-touch flex-row items-center justify-between"
                      style={{ gap: spacing.grid }}
                    >
                      <View className="flex-1">
                        <AppText variant="body">
                          {place.city
                            ? `${place.city}, ${place.country}`
                            : place.country}
                        </AppText>
                        {place.year ? (
                          <AppText variant="caption" tone="secondary">
                            {String(place.year)}
                          </AppText>
                        ) : null}
                      </View>
                      {onRemovePlace ? (
                        <Button
                          label="Remove"
                          variant="danger"
                          onPress={() => onRemovePlace(place.id)}
                          loading={removingPlaceId === place.id}
                          accessibilityLabel={`Remove ${place.city ? `${place.city}, ` : ""}${place.country}`}
                          testID={`trail-stamps-remove-${place.id}`}
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {data!.upNext.length > 0 ? (
            <View style={{ gap: spacing.grid }} testID="trail-stamps-up-next">
              <SectionHeader title="Up next" />
              <View style={{ gap: spacing.grid }}>
                {data!.upNext.map((u) => (
                  <UpNextRow
                    key={u.tripId}
                    item={u}
                    onPress={
                      onOpenTrip ? () => onOpenTrip(u.tripId) : undefined
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function StampCard({
  stamp,
  onPress,
}: {
  stamp: CountryStamp;
  onPress?: () => void;
}) {
  // The first city with its own photo, else the country's own, else the general photo.
  const photo =
    [...stamp.photoCities, stamp.country]
      .map(destinationPhoto)
      .find((p) => !p.general) ?? destinationPhoto(stamp.country);
  const trips = stamp.tripIds.length;
  const label = [
    stamp.country,
    stamp.year ? String(stamp.year) : null,
    stamp.cities.join(", "),
    trips > 0 ? `${trips} ${trips === 1 ? "trip" : "trips"}` : "added by you",
  ]
    .filter(Boolean)
    .join(", ");
  // A card with nothing to open is plain content: the label sits on a wrapper so screen readers still read it.
  return (
    <View
      accessible={!onPress}
      accessibilityLabel={onPress ? undefined : label}
    >
      <PressableOpacity
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityRole={onPress ? "button" : undefined}
        testID={`trail-stamp-${stamp.country}`}
      >
        <PhotoSurface
          source={photo.source}
          imageLabel={photo.label}
          height={provisional.hero.listCard}
        >
          <View
            className="flex-1 justify-between"
            style={{ padding: spacing.screenMargin }}
          >
            <View className="flex-row items-start justify-between">
              <AppText variant="display" aria-hidden>
                {stamp.flag ?? ""}
              </AppText>
              <AppText variant="labelEmphasis">
                {[
                  stamp.addedByYou ? "Added by you" : null,
                  stamp.year ? String(stamp.year) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
            </View>
            <View>
              <AppText variant="title" numberOfLines={1}>
                {stamp.country}
              </AppText>
              <AppText
                variant="label"
                numberOfLines={2}
                testID={`trail-stamp-cities-${stamp.country}`}
              >
                {stamp.cities.join(" · ")}
              </AppText>
            </View>
          </View>
        </PhotoSurface>
      </PressableOpacity>
    </View>
  );
}

function UpNextRow({ item, onPress }: { item: UpNext; onPress?: () => void }) {
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={`${item.title}${item.when ? `, ${item.when}` : ""}`}
      accessibilityRole={onPress ? "button" : undefined}
      className="min-h-touch flex-row items-center rounded-card bg-card"
      style={{ padding: provisional.cardPadding, gap: spacing.grid }}
      testID={`trail-up-next-${item.tripId}`}
    >
      <AppText variant="heading" aria-hidden>
        {item.flag ?? ""}
      </AppText>
      <View className="flex-1">
        <AppText variant="body">{item.title}</AppText>
        {item.when ? (
          <AppText variant="caption" tone="secondary">
            {item.when}
          </AppText>
        ) : null}
      </View>
    </PressableOpacity>
  );
}
