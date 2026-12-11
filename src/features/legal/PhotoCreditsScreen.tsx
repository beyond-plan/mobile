import { View } from 'react-native';

import { AppText, CardList, IconButton, PressableOpacity, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { PHOTO_CREDITS, type PhotoCredit } from '@/content/photoCredits';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

type Props = { onBack: () => void; onOpenSource: (url: string) => void; credits?: readonly PhotoCredit[] };

/**
 * Who took the destination photos. The pictures are in colour for upcoming trips and black and white for past trips; the originals are free to
 * use (Wikimedia Commons, CC0 / public domain / CC BY). No approved design; plain list in the Documents style.
 */
export function PhotoCreditsScreen({ onBack, onOpenSource, credits = PHOTO_CREDITS }: Props) {
  return (
    <Screen
      testID="credits-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="credits-back" />} />}>
      <TitleBlock
        title="Photo credits"
        subtitle="Destination photos come from Wikimedia Commons and Unsplash. They are free to use. Thank you to the photographers."
      />
      <View style={{ gap: spacing.grid }}>
        <CardList>
          {credits.map((c) => (
            <PressableOpacity
              key={c.place}
              onPress={() => onOpenSource(c.url)}
              accessibilityRole="link"
              accessibilityLabel={`${c.place}: photo by ${c.author}, ${c.license}. Opens the source.`}
              testID={`credits-${c.place}`}
              className="min-h-touch justify-center"
              style={{ paddingVertical: provisional.layout.group, gap: 2 }}>
              <AppText variant="labelEmphasis">{c.place}</AppText>
              <AppText variant="caption" tone="secondary">
                {c.author} · {c.license}
              </AppText>
            </PressableOpacity>
          ))}
        </CardList>
      </View>
    </Screen>
  );
}
