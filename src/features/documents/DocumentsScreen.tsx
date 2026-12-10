import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, CardList, EmptyState, FilterChips, IconButton, IconWell, PressableOpacity, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { useAppSettings } from '@/lib/appSettingsStore';
import { ArrowLeft, BookText } from '@/components/ui/icons';
import type { ReadinessView } from '@/data/readiness';
import type { EntryCardView } from '@/data/visaHints';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { ReadinessPanel } from './ReadinessPanel';

export type DocumentRow = {
  id: string;
  title: string;
  /** e.g. "PDF · 1.2 MB · Jun 10". */
  details: string;
  /** Only the uploader can delete. */
  canDelete: boolean;
  /** Only the uploader's own files can be shared; shared files are visible to the whole trip. */
  shared: boolean;
  /** The uploader can switch sharing. */
  canShare: boolean;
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
  readiness: ReadinessView;
  readyBusyKeys: ReadonlySet<string>;
  onToggleReady: (itemKey: string) => void;
  onOpenSource: () => void;
  entry?: EntryCardView | null;
  onEditPassport?: () => void;
  onOpenEntrySource?: () => void;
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
  onToggleShare: (documentId: string) => void;
  /** Saving files on the phone for no-signal use; left out where that isn't possible (the web). */
  offline?: { savedIds: ReadonlySet<string>; onToggle: (documentId: string) => void };
  onBack: () => void;
  /** Which section opens first. */
  initialTab?: 'ready' | 'files';
};

/**
 * A trip's documents. No approved design exists; built from existing components in the Create Trip
 * style (user decision 2026-12-03). Pick a file, name it, upload; tap a document to open it; the
 * uploader can delete with a second tap.
 */
export function DocumentsScreen({
  destination,
  readiness,
  readyBusyKeys,
  onToggleReady,
  onOpenSource,
  entry,
  onEditPassport,
  onOpenEntrySource,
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
  onToggleShare,
  offline,
  onBack,
  initialTab = 'ready',
}: DocumentsScreenProps) {
  const uploadsPaused = !useAppSettings().uploadsEnabled;
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [tab, setTab] = useState<'ready' | 'files'>(initialTab);

  return (
    <Screen
      testID="documents-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={uploading ? undefined : onBack} testID="documents-back" />} />}>
      <TitleBlock title="Documents" overline={destination} subtitle="Get ready together. Everyone sees who is ready, and nobody sees anyone else’s files." />

      <FilterChips
        options={[
          { key: 'ready', label: 'Ready to go' },
          { key: 'files', label: 'My files' },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Documents sections"
      />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="documents-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {tab === 'ready' ? (
        <ReadinessPanel
          view={readiness}
          busyKeys={readyBusyKeys}
          onToggle={onToggleReady}
          onOpenSource={onOpenSource}
          entry={entry}
          onEditPassport={onEditPassport}
          onOpenEntrySource={onOpenEntrySource}
        />
      ) : (
        <>
          <AppText variant="caption" tone="secondary">
            Files you add here are private. Only you can open them, unless you choose to share one with the trip.
          </AppText>
      {pending ? (
        <Card surface="dark" testID="documents-pending">
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="secondary" numberOfLines={1}>
              {pending.fileName} · {pending.details}
            </AppText>
            <TextField
              label="Name"
              value={pending.title}
              onChangeText={onPendingTitleChange}
              autoCapitalize="sentences"
              editable={!uploading}
              error={pending.titleError ?? undefined}
              testID="documents-pending-title"
            />
            <Button label="Upload" onPress={onUpload} loading={uploading} disabled={uploadsPaused} testID="documents-upload" />
            <Button label="Cancel" variant="dark" onPress={onCancelUpload} disabled={uploading} testID="documents-upload-cancel" />
          </View>
        </Card>
      ) : (
        <View style={{ gap: spacing.grid }}>
          <Button label="Upload a document" onPress={onPick} loading={picking} disabled={uploadsPaused} testID="documents-pick" />
          <AppText variant="caption" tone="secondary" className="text-center">
            {uploadsPaused ? 'Uploads are paused for the moment. Your files still open.' : 'PDF or photo, up to 10 MB.'}
          </AppText>
        </View>
      )}

      {documents.length === 0 ? (
        <EmptyState icon={BookText} title="No files yet." testID="documents-empty" />
      ) : (
        <CardList>
          {documents.map((doc) => {
            const busy = busyIds.has(doc.id);
            const confirming = confirmingDeleteId === doc.id;
            return (
              <View key={doc.id} style={{ paddingVertical: spacing.grid / 2 }}>
                <PressableOpacity
                  onPress={busy ? undefined : () => onOpen(doc.id)}
                  accessibilityLabel={`Open ${doc.title}, ${doc.details}, ${doc.shared ? 'shared with the trip' : 'only you can see it'}`}
                  testID={`documents-item-${doc.id}`}
                  className="min-h-touch flex-row items-center"
                  style={{ gap: provisional.layout.group, paddingVertical: spacing.grid / 2 }}>
                  <IconWell icon={BookText} size={44} iconSize={20} />
                  <View className="flex-1">
                    <AppText variant="labelEmphasis" numberOfLines={2}>
                      {doc.title}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {doc.details} · {doc.shared ? 'Shared with the trip' : 'Only you'}{offline?.savedIds.has(doc.id) ? ' · Saved on phone' : ''}
                    </AppText>
                  </View>
                </PressableOpacity>
                {doc.canShare || doc.canDelete || offline ? (
                  <View className="flex-row flex-wrap" style={{ columnGap: provisional.layout.section, paddingLeft: 44 + provisional.layout.group }}>
                    {doc.canShare ? (
                      <AppText
                        variant="labelEmphasis"
                        tone="secondary"
                        accessibilityRole="button"
                        accessibilityLabel={doc.shared ? `Make ${doc.title} private` : `Share ${doc.title} with the trip`}
                        onPress={busy ? undefined : () => onToggleShare(doc.id)}
                        className="min-h-touch"
                        style={{ paddingVertical: spacing.grid }}
                        testID={`documents-share-${doc.id}`}>
                        {doc.shared ? 'Make private' : 'Share with trip'}
                      </AppText>
                    ) : null}
                    {offline ? (
                      <AppText
                        variant="labelEmphasis"
                        tone="secondary"
                        accessibilityRole="button"
                        accessibilityLabel={offline.savedIds.has(doc.id) ? `Remove ${doc.title} from this phone` : `Save ${doc.title} on this phone for offline use`}
                        onPress={busy ? undefined : () => offline.onToggle(doc.id)}
                        className="min-h-touch"
                        style={{ paddingVertical: spacing.grid }}
                        testID={`documents-offline-${doc.id}`}>
                        {offline.savedIds.has(doc.id) ? 'Remove from phone' : 'Save on phone'}
                      </AppText>
                    ) : null}
                    {doc.canDelete ? (
                      <AppText
                        variant="labelEmphasis"
                        tone={confirming ? 'negative' : 'secondary'}
                        accessibilityRole="button"
                        accessibilityLabel={confirming ? `Confirm deleting ${doc.title}` : `Delete ${doc.title}`}
                        className="min-h-touch"
                        style={{ paddingVertical: spacing.grid }}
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
                ) : null}
              </View>
            );
          })}
        </CardList>
      )}
        </>
      )}
    </Screen>
  );
}
