import { View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import type { ActivityPerson } from './ItineraryScreen';

const MAX_AVATARS = 3;

/** Up to three faces of the people going, then "3/5": how many of the trip are going. */
export function GoingStrip({ people, total, testID }: { people: readonly ActivityPerson[]; total: number; testID?: string }) {
  const shown = people.slice(0, MAX_AVATARS);
  const more = people.length - shown.length;
  return (
    <View className="flex-row items-center" style={{ gap: spacing.grid / 2, marginTop: spacing.grid / 2 }} testID={testID}>
      {people.length === 0 ? (
        <AppText variant="caption" tone="secondary" testID={testID ? `${testID}-none` : undefined}>
          No one yet
        </AppText>
      ) : (
        <>
          <View className="flex-row" style={{ gap: spacing.grid / 4 }}>
            {shown.map((p) => (
              <Avatar key={p.id} name={p.name} photoUrl={p.photoUrl} size={provisional.avatar.smallSize} />
            ))}
          </View>
          {more > 0 ? (
            <AppText variant="caption" tone="secondary">
              +{more}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="secondary" testID={testID ? `${testID}-count` : undefined}>
            {people.length}/{total}
          </AppText>
        </>
      )}
    </View>
  );
}
