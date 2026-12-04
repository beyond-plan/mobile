import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { spacing } from '@/theme/tokens';

export type DocumentRow = {
  id: string;
  title: string;
  /** e.g. "PDF · 1.2 MB · Jun 10". */
  details: string;
  /** Only the uploader can delete. */
  canDelete: boolean;
};

export type PendingUpload = {
  fileName: string;
  /** e.g. "PDF · 1.2 MB". */
  details: string;
  title: string;
  titleError: string | null;
};

export type DocumentsScreenProps = {
  destination: string;
  documents: readonly DocumentRow[];
  /** A picked file waiting for its name and the Upload tap; null when nothing is picked. */
  pending: PendingUpload | null;
  picking: boolean;
  uploading: boolean;
  /** Documents with an open or delete in flight. */
  busyIds: ReadonlySet<string>;
  errorMessage: string | null;
  onPick: () => void;
  onPendingTitleChange: (value: string) => void;
  onUpload: () => void;
  onCancelUpload: () => void;
  onOpen: (documentId: string) => void;
  onDelete: (documentId: string) => void;
  onBack: () => void;
};

/**
 * A trip's documents. No approved design exists; built from existing components in the Create Trip
 * style (user decision 2026-12-03). Pick a file, name it, upload; tap a document to open it; the
 * uploader can delete with a second tap.
 */
export function DocumentsScreen({
  destination,
  documents,
  pending,
  picking,
  uploading,
  busyIds,
  errorMessage,
  onPick,
  onPendingTitleChange,
  onUpload,
  onCancelUpload,
  onOpen,
  onDelete,
  onBack,
}: DocumentsScreenProps) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  return (
    <Screen
      testID="documents-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={uploading ? undefined : onBack} testID="documents-back" />} />}>
      <TitleBlock title="Trip documents" subtitle={`Tickets, visas and bookings for your ${destination} trip.`} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="documents-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {pending ? (
        <Card surface="dark" testID="documents-pending">
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="secondary" numberOfLines={1}>
              {pending.fileName} · {pending.details}
            </AppText>
            <TextField
              label="Name"
              labelVariant="labelEmphasis"
              labelTone="white"
              value={pending.title}
              onChangeText={onPendingTitleChange}
              autoCapitalize="sentences"
              editable={!uploading}
              error={pending.titleError ?? undefined}
              testID="documents-pending-title"
            />
            <Button label="Upload" onPress={onUpload} loading={uploading} testID="documents-upload" />
            <AppText
              variant="label"
              tone="secondary"
              onPress={uploading ? undefined : onCancelUpload}
              accessibilityRole="button"
              testID="documents-upload-cancel">
              Cancel
            </AppText>
          </View>
        </Card>
      ) : (
        <View style={{ gap: spacing.grid }}>
          <Button label="Upload a document" variant="dark" onPress={onPick} loading={picking} testID="documents-pick" />
          <AppText variant="caption" tone="secondary">
            PDF or photo, up to 10 MB.
          </AppText>
        </View>
      )}

      {documents.length === 0 ? (
        // Empty state is undesigned: plain secondary text only.
        <AppText variant="label" tone="secondary" testID="documents-empty">
          No documents yet.
        </AppText>
      ) : (
        <View style={{ gap: spacing.grid }}>
          {documents.map((doc) => {
            const busy = busyIds.has(doc.id);
            const confirming = confirmingDeleteId === doc.id;
            return (
              <Card
                key={doc.id}
                surface="dark"
                onPress={busy ? undefined : () => onOpen(doc.id)}
                accessibilityLabel={`Open ${doc.title}, ${doc.details}`}
                testID={`documents-item-${doc.id}`}>
                <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                  <View className="flex-1">
                    <AppText variant="body" numberOfLines={2}>
                      {doc.title}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {doc.details}
                    </AppText>
                  </View>
                  {doc.canDelete ? (
                    <AppText
                      variant="label"
                      tone={confirming ? 'white' : 'secondary'}
                      accessibilityRole="button"
                      accessibilityLabel={confirming ? `Confirm deleting ${doc.title}` : `Delete ${doc.title}`}
                      onPress={
                        busy
                          ? undefined
                          : () => {
                              if (confirming) {
                                setConfirmingDeleteId(null);
                                onDelete(doc.id);
                              } else {
                                setConfirmingDeleteId(doc.id);
                              }
                            }
                      }
                      testID={`documents-delete-${doc.id}`}>
                      {confirming ? 'Tap to delete' : 'Delete'}
                    </AppText>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
