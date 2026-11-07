import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';
import { PressableOpacity } from './PressableOpacity';

export type FilterOption<K extends string> = { key: K; label: string };

type Props<K extends string> = {
  options: readonly FilterOption<K>[];
  /** The option shown as selected. */
  value: K;
  /**
   * Omit for a PRESENTATIONAL filter: options render the selected/unselected styling only, with no
   * press handling and no tab/tablist roles, so the control does not imply it works.
   */
  onChange?: (key: K) => void;
  accessibilityLabel: string;
};

/**
 * Trip status filter (Budget). Selected option: ivory pill, dark Inter 600 text; others: white
 * Inter 500 text on the dark track. Options size to their labels (longer labels get more room) and
 * labels wrap rather than truncate. Track/option sizes are PROVISIONAL.
 */
export function SegmentedFilter<K extends string>({ options, value, onChange, accessibilityLabel }: Props<K>) {
  const f = provisional.filter;
  const interactive = Boolean(onChange);
  return (
    <View
      accessibilityRole={interactive ? 'tablist' : undefined}
      accessibilityLabel={accessibilityLabel}
      className="flex-row rounded-full bg-card"
      style={{ padding: f.trackPadding }}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <PressableOpacity
            key={o.key}
            // Roles/state only when interactive; PressableOpacity renders a plain View without onPress.
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={onChange ? () => onChange(o.key) : undefined}
            testID={`filter-${o.key}`}
            className={`min-h-touch items-center justify-center rounded-full ${selected ? 'bg-ivory-primary' : ''}`}
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: f.optionPaddingHorizontal }}>
            <AppText
              variant={selected ? 'filterLabelSelected' : 'filterLabel'}
              tone={selected ? 'dark' : 'white'}
              className="text-center">
              {o.label}
            </AppText>
          </PressableOpacity>
        );
      })}
    </View>
  );
}
