import { ScrollView, View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { PressableOpacity } from './PressableOpacity';
import type { FilterOption } from './SegmentedFilter';

type Props<K extends string> = {
  options: readonly FilterOption<K>[];
  value: K;
  /** Omit for a presentational set: no press handling and no tab roles. */
  onChange?: (key: K) => void;
  accessibilityLabel: string;
};

/** A scrolling row of filter chips, so labels keep their full size on narrow phones. */
export function FilterChips<K extends string>({ options, value, onChange, accessibilityLabel }: Props<K>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -spacing.screenMargin, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: spacing.screenMargin }}>
      <View
        accessibilityRole={onChange ? 'tablist' : undefined}
        accessibilityLabel={accessibilityLabel}
        className="flex-row"
        style={{ gap: spacing.grid }}>
        {options.map((o) => {
          const selected = o.key === value;
          return (
            <PressableOpacity
              key={o.key}
              accessibilityRole="tab"
              aria-selected={selected}
              accessibilityLabel={o.label}
              onPress={onChange ? () => onChange(o.key) : undefined}
              testID={`filter-${o.key}`}
              className={`min-h-touch items-center justify-center rounded-full border px-4 ${selected ? 'border-ivory-primary bg-ivory-primary' : 'border-border'}`}>
              <AppText variant={selected ? 'labelEmphasis' : 'label'} tone={selected ? 'dark' : 'white'}>
                {o.label}
              </AppText>
            </PressableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}
