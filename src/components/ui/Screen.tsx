import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { provisional } from '@/theme/provisional';

type Props = {
  /** Fixed header above the scrolling content (e.g. ScreenHeader). */
  header?: ReactNode;
  children: ReactNode;
  testID?: string;
};

/**
 * Screen shell: #0D0D0D background, 20 dp horizontal margin (approved token), respects the top safe
 * area. The bottom inset is owned by the tab bar shell, which is wired in the screen phase.
 */
export function Screen({ header, children, testID }: Props) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background" testID={testID}>
      {header ? <View className="px-screen">{header}</View> : null}
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-screen pb-screen"
        contentContainerStyle={{ gap: provisional.stackGap }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
