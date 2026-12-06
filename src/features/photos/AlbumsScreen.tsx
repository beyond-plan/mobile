import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, CardList, EmptyState, IconButton, IconWell, PressableOpacity, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Images } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type AlbumRow = {
  id: string;
  title: string;
  /** e.g. "Google Photos · Jun 10". */
  details: string;
  canDelete: boolean;
};

export type AlbumsScreenProps = {
  destination: string;
  albums: readonly AlbumRow[];
  url: string;
  title: string;
  urlError: string | null;
  titleError: string | null;
  saving: boolean;
  busyIds: ReadonlySet<string>;
  errorMessage: string | null;
  onUrlChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onAdd: () => void;
  onOpen: (albumId: string) => void;
  onDelete: (albumId: string) => void;
  onBack: () => void;
};

/**
 * Shared photo albums for a trip. Everyone keeps their full-quality photos in one shared album
 * (Google Photos, iCloud…) and Tomo keeps the link. No approved design exists; built from existing
 * components in the Documents style.
 */
export function AlbumsScreen({
  destination,
  albums,
  url,
  title,
  urlError,
  titleError,
  saving,
  busyIds,
  errorMessage,
  onUrlChange,
  onTitleChange,
  onAdd,
  onOpen,
  onDelete,
  onBack,
}: AlbumsScreenProps) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  return (
    <Screen
      testID="photos-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="photos-back" />} />}>
      <TitleBlock title="Trip photos" overline={destination} subtitle="Keep everyone's photos in one shared album, at full quality. Add the link here." />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="photos-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Card surface="dark" testID="photos-form">
        <View style={{ gap: spacing.grid }}>
          <TextField
            label="Album link"
            value={url}
            onChangeText={onUrlChange}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            editable={!saving}
            error={urlError ?? undefined}
            testID="photos-url"
          />
          <TextField label="Name" value={title} onChangeText={onTitleChange} autoCapitalize="sentences" editable={!saving} error={titleError ?? undefined} testID="photos-title" />
          <Button label="Add album" onPress={onAdd} loading={saving} testID="photos-add" />
          <AppText variant="caption" tone="secondary" className="text-center">
            Google Photos, iCloud, Dropbox, OneDrive or Google Drive. Tomo stores the link, not the photos.
          </AppText>
        </View>
      </Card>

      {albums.length === 0 ? (
        <EmptyState icon={Images} title="No albums yet." testID="photos-empty" />
      ) : (
        <CardList>
          {albums.map((album) => {
            const busy = busyIds.has(album.id);
            const confirming = confirmingDeleteId === album.id;
            return (
              <PressableOpacity
                key={album.id}
                onPress={busy ? undefined : () => onOpen(album.id)}
                accessibilityLabel={`Open ${album.title}, ${album.details}`}
                testID={`photos-item-${album.id}`}
                className="min-h-touch flex-row items-center"
                style={{ gap: provisional.layout.group, paddingVertical: provisional.layout.group }}>
                <IconWell icon={Images} size={44} iconSize={20} />
                <View className="flex-1">
                  <AppText variant="labelEmphasis" numberOfLines={2}>
                    {album.title}
                  </AppText>
                  <AppText variant="caption" tone="secondary">
                    {album.details}
                  </AppText>
                </View>
                {album.canDelete ? (
                  <AppText
                    variant="labelEmphasis"
                    tone={confirming ? 'negative' : 'secondary'}
                    accessibilityRole="button"
                    accessibilityLabel={confirming ? `Confirm removing ${album.title}` : `Remove ${album.title}`}
                    onPress={
                      busy
                        ? undefined
                        : () => {
                            if (confirming) {
                              setConfirmingDeleteId(null);
                              onDelete(album.id);
                            } else {
                              setConfirmingDeleteId(album.id);
                            }
                          }
                    }
                    testID={`photos-delete-${album.id}`}>
                    {confirming ? 'Tap to remove' : 'Remove'}
                  </AppText>
                ) : null}
              </PressableOpacity>
            );
          })}
        </CardList>
      )}
    </Screen>
  );
}
