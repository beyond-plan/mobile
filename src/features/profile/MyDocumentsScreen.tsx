import { View } from 'react-native';

import { AppText, CardList, EmptyState, IconButton, ListRow, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft, ClipboardCheck } from '@/components/ui/icons';
import type { MyDocumentsTrip } from '@/data/myDocuments';
import { spacing } from '@/theme/tokens';

type Props = { trips: readonly MyDocumentsTrip[]; onOpenTrip: (tripId: string) => void; onBack: () => void };

const filesText = (n: number) => (n === 0 ? 'No files yet' : n === 1 ? '1 file' : `${n} files`);

/** One place to see your "ready to go" progress and files for every trip. Tapping a trip opens its Documents. */
export function MyDocumentsScreen({ trips, onOpenTrip, onBack }: Props) {
  return (
    <Screen
      testID="my-documents-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="my-documents-back" />} />}>
      <TitleBlock title="My documents" subtitle="Your checklist and files for each trip. Only you see your files unless you share them." />
      {trips.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No trips yet" body="Create or join a trip and its checklist will show up here." testID="my-documents-empty" />
      ) : (
        <View style={{ gap: spacing.grid }}>
          <CardList>
            {trips.map((t) => (
              <ListRow
                key={t.tripId}
                icon={ClipboardCheck}
                title={t.destination}
                detail={`${t.dates} · ${filesText(t.files)}`}
                progress={{ value: t.total ? t.done / t.total : 0, label: `${t.done} of ${t.total} ready` }}
                onPress={() => onOpenTrip(t.tripId)}
                testID={`my-documents-trip-${t.tripId}`}
              />
            ))}
          </CardList>
          <AppText variant="caption" tone="secondary">
            Ticks show what you have prepared. Trip-mates see how far along you are, never your files.
          </AppText>
        </View>
      )}
    </Screen>
  );
}
