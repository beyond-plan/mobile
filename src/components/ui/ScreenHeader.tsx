import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Wordmark } from './Wordmark';

type Props = {
  /** Usually an IconButton (back). Empty slots keep the wordmark centred. */
  left?: ReactNode;
  /** Usually an IconButton (notifications, more actions). */
  right?: ReactNode;
};

/** Header with centred Prava wordmark and optional side actions (Home, Itinerary, Budget). */
export function ScreenHeader({ left, right }: Props) {
  return (
    <View className="min-h-touch flex-row items-center justify-between">
      <View className="min-w-touch items-start">{left}</View>
      <Wordmark />
      <View className="min-w-touch items-end">{right}</View>
    </View>
  );
}
