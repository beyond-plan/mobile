import { useState } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';

import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';
import { PressableOpacity } from './PressableOpacity';

export type DayOption = {
  key: string;
  /** e.g. "Tue" */
  weekday: string;
  /** e.g. "Jun 10" */
  date: string;
};

type Props = {
  days: readonly DayOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
};

/**
 * Horizontal day/date selector (Itinerary). Every day card has the same width: the available width
 * divided by the visible-day count (five in the reference), so five cards fill the row exactly and
 * any further days scroll at the same width. Selected day: ivory surface, dark text; others: dark
 * card, white text. Weekday: Inter 600; date: Inter 400. Sizes are PROVISIONAL.
 */
export function DaySelector({ days, selectedKey, onSelect }: Props) {
  const d = provisional.daySelector;
  const [rowWidth, setRowWidth] = useState(0);
  const cardWidth = rowWidth > 0 ? (rowWidth - d.gap * (d.visibleDays - 1)) / d.visibleDays : 0;

  const onLayout = (e: LayoutChangeEvent) => setRowWidth(e.nativeEvent.layout.width);

  return (
    <View onLayout={onLayout} testID="day-selector">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerStyle={{ gap: d.gap }}>
        {days.map((day) => {
          const selected = day.key === selectedKey;
          return (
            <PressableOpacity
              key={day.key}
              accessibilityRole="tab"
              aria-selected={selected}
              accessibilityLabel={`${day.weekday} ${day.date}`}
              onPress={() => onSelect(day.key)}
              testID={`day-${day.key}`}
              className={`min-h-touch items-center justify-center rounded-card ${selected ? 'bg-ivory-primary' : 'bg-card'}`}
              style={[
                // Hidden until measured so cards never render at a content-based width.
                cardWidth > 0 ? { width: cardWidth } : { opacity: 0 },
                { paddingHorizontal: d.paddingHorizontal, paddingVertical: d.paddingVertical },
              ]}>
              <AppText variant="labelEmphasis" tone={selected ? 'dark' : 'white'} className="text-center">
                {day.weekday}
              </AppText>
              <AppText variant="label" tone={selected ? 'dark' : 'white'} className="text-center">
                {day.date}
              </AppText>
            </PressableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}
