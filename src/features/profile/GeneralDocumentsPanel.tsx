import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, CardList, EmptyState, FilterChips, IconWell, PressableOpacity, TextField } from '@/components/ui';
import { BookText } from '@/components/ui/icons';
import { categoryLabel, MAX_PERSONAL_DOCUMENTS, PERSONAL_CATEGORIES, type PersonalCategory } from '@/data/personalDocuments';
import { useAppSettings } from '@/lib/appSettingsStore';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type GeneralDocRow = { id: string; title: string; category: PersonalCategory; /** e.g. "PDF · 1.2 MB · Jun 10". */ details: string };

export type PendingGeneralUpload = { fileName: string; details: string; title: string; titleError: string | null; category: PersonalCategory };

export type GeneralDocsProps = {
  documents: readonly GeneralDocRow[];
  pending: PendingGeneralUpload | null;
  picking: boolean;
  uploading: boolean;
  /** Documents with an open, delete or copy in flight. */
  busyIds: ReadonlySet<string>;
  /** Good news to show, e.g. that a copy was added. */
  notice: string | null;
  errorMessage: string | null;
  /** Trips the person can add a document to. */
  trips: readonly { tripId: string; destination: string; dates: string }[];
  onPick: () => void;
  onPendingTitleChange: (value: string) => void;
  onPendingCategoryChange: (category: PersonalCategory) => void;
  onUpload: () => void;
  onCancelUpload: () => void;
  onOpen: (documentId: string) => void;
  onDelete: (documentId: string) => void;
  onAddToTrip: (documentId: string, tripId: string) => void;
  /** Whether the health documents notice has been accepted; until then a Health upload asks first. */
  healthNoticeAccepted?: boolean;
  onAcceptHealthNotice?: () => void;
  /** Saving files on the phone for no-signal use; left out where that isn't possible (the web). */
  offline?: { savedIds: ReadonlySet<string>; onToggle: (documentId: string) => void };
};

const actionStyle = { paddingVertical: spacing.grid };

/**
 * General documents: files that belong to the person, not to a trip. No approved design; built from the
 * Documents screen's pieces (user decision 2026-12-10). Only the person ever sees these files.
 */
export function GeneralDocumentsPanel(p: GeneralDocsProps) {
  const uploadsPaused = !useAppSettings().uploadsEnabled;
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [addingToId, setAddingToId] = useState<string | null>(null);
  const atLimit = p.documents.length >= MAX_PERSONAL_DOCUMENTS;
  const needsNotice = p.pending?.category === 'health' && p.healthNoticeAccepted === false;

  return (
    <View style={{ gap: spacing.grid }} testID="general-documents">
      <AppText variant="caption" tone="secondary">
        Files you keep for every trip, like your passport. Only you can see them. Add one to a trip when you need it there.
      </AppText>

      {p.errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="general-error">
          {p.errorMessage}
        </AnnouncedText>
      ) : null}
      {p.notice ? (
        <AnnouncedText variant="caption" tone="positive" testID="general-notice">
          {p.notice}
        </AnnouncedText>
      ) : null}

      {p.pending ? (
        <Card surface="dark" testID="general-pending">
          <View style={{ gap: spacing.grid }}>
            <AppText variant="label" tone="secondary" numberOfLines={1}>
              {p.pending.fileName} · {p.pending.details}
            </AppText>
            <TextField
              label="Name"
              value={p.pending.title}
              onChangeText={p.onPendingTitleChange}
              autoCapitalize="sentences"
              editable={!p.uploading}
              error={p.pending.titleError ?? undefined}
              testID="general-pending-title"
            />
            <FilterChips
              options={PERSONAL_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
              value={p.pending.category}
              onChange={p.onPendingCategoryChange}
              accessibilityLabel="Document type"
            />
            {needsNotice ? (
              <View style={{ gap: spacing.grid }} testID="general-health-notice">
                <AppText variant="labelEmphasis">Before you add a health document</AppText>
                <AppText variant="label">
                  It is stored privately for your account only. Nobody else can see it, including people on your trips. Tomo doesn&apos;t read it or check it, and it shows on your Emergency card so a doctor can see it. You can delete it any time.
                </AppText>
                <Button label="I understand, continue" onPress={p.onAcceptHealthNotice} loading={p.uploading} testID="general-health-accept" />
              </View>
            ) : (
              <Button label="Upload" onPress={p.onUpload} loading={p.uploading} disabled={uploadsPaused} testID="general-upload" />
            )}
            <Button label="Cancel" variant="dark" onPress={p.onCancelUpload} disabled={p.uploading} testID="general-upload-cancel" />
          </View>
        </Card>
      ) : (
        <View style={{ gap: spacing.grid }}>
          <Button label="Add a general document" onPress={p.onPick} loading={p.picking} disabled={uploadsPaused || atLimit} testID="general-pick" />
          <AppText variant="caption" tone="secondary" className="text-center">
            {uploadsPaused
              ? 'Uploads are paused for the moment. Your files still open.'
              : atLimit
                ? `You have ${MAX_PERSONAL_DOCUMENTS} documents, the most you can keep. Delete one to add another.`
                : 'PDF or photo, up to 10 MB.'}
          </AppText>
        </View>
      )}

      {p.documents.length === 0 ? (
        <EmptyState icon={BookText} title="No general documents yet." body="Add your passport, ID or insurance once and use it on any trip." testID="general-empty" />
      ) : (
        <CardList>
          {p.documents.map((doc) => {
            const busy = p.busyIds.has(doc.id);
            const confirming = confirmingDeleteId === doc.id;
            const adding = addingToId === doc.id;
            return (
              <View key={doc.id} style={{ paddingVertical: spacing.grid / 2 }} testID={`general-doc-${doc.id}`}>
                <PressableOpacity
                  onPress={busy ? undefined : () => p.onOpen(doc.id)}
                  accessibilityLabel={`Open ${doc.title}, ${categoryLabel(doc.category)}, ${doc.details}`}
                  testID={`general-item-${doc.id}`}
                  className="min-h-touch flex-row items-center"
                  style={{ gap: provisional.layout.group, paddingVertical: spacing.grid / 2 }}>
                  <IconWell icon={BookText} size={44} iconSize={20} />
                  <View className="flex-1">
                    <AppText variant="labelEmphasis" numberOfLines={2}>
                      {doc.title}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {categoryLabel(doc.category)} · {doc.details}
                      {p.offline?.savedIds.has(doc.id) ? ' · Saved on phone' : ''}
                    </AppText>
                  </View>
                </PressableOpacity>
                <View className="flex-row flex-wrap" style={{ columnGap: provisional.layout.section, paddingLeft: 44 + provisional.layout.group }}>
                  <AppText
                    variant="labelEmphasis"
                    tone="secondary"
                    accessibilityRole="button"
                    accessibilityLabel={adding ? `Close the trip list for ${doc.title}` : `Add ${doc.title} to a trip`}
                    onPress={busy ? undefined : () => setAddingToId(adding ? null : doc.id)}
                    className="min-h-touch"
                    style={actionStyle}
                    testID={`general-add-${doc.id}`}>
                    {adding ? 'Close' : 'Add to a trip'}
                  </AppText>
                  {p.offline ? (
                    <AppText
                      variant="labelEmphasis"
                      tone="secondary"
                      accessibilityRole="button"
                      accessibilityLabel={p.offline.savedIds.has(doc.id) ? `Remove ${doc.title} from this phone` : `Save ${doc.title} on this phone for offline use`}
                      onPress={busy ? undefined : () => p.offline!.onToggle(doc.id)}
                      className="min-h-touch"
                      style={actionStyle}
                      testID={`general-offline-${doc.id}`}>
                      {p.offline.savedIds.has(doc.id) ? 'Remove from phone' : 'Save on phone'}
                    </AppText>
                  ) : null}
                  <AppText
                    variant="labelEmphasis"
                    tone={confirming ? 'negative' : 'secondary'}
                    accessibilityRole="button"
                    accessibilityLabel={confirming ? `Confirm deleting ${doc.title}` : `Delete ${doc.title}`}
                    className="min-h-touch"
                    style={actionStyle}
                    onPress={
                      busy
                        ? undefined
                        : () => {
                            if (confirming) {
                              setConfirmingDeleteId(null);
                              p.onDelete(doc.id);
                            } else {
                              setConfirmingDeleteId(doc.id);
                            }
                          }
                    }
                    testID={`general-delete-${doc.id}`}>
                    {confirming ? 'Tap to delete' : 'Delete'}
                  </AppText>
                </View>
                {adding ? (
                  <View style={{ gap: spacing.grid, paddingLeft: 44 + provisional.layout.group }} testID={`general-trips-${doc.id}`}>
                    <AppText variant="caption" tone="secondary">
                      A copy goes into the trip&apos;s documents, private to you until you share it there.
                    </AppText>
                    {p.trips.length === 0 ? (
                      <AppText variant="caption" tone="secondary">
                        You have no trips yet.
                      </AppText>
                    ) : (
                      p.trips.map((t) => (
                        <Button
                          key={t.tripId}
                          label={`${t.destination} · ${t.dates}`}
                          accessibilityLabel={`Add ${doc.title} to ${t.destination}`}
                          variant="dark"
                          onPress={() => {
                            setAddingToId(null);
                            p.onAddToTrip(doc.id, t.tripId);
                          }}
                          disabled={busy || uploadsPaused}
                          testID={`general-to-${doc.id}-${t.tripId}`}
                        />
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        </CardList>
      )}
    </View>
  );
}
