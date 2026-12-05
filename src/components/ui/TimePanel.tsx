import { View } from 'react-native';

import { fromClockTime, toClockTime, type ClockTime, type Period } from '@/lib/timeOfDay';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Button } from './Button';
import { PressableOpacity } from './PressableOpacity';

const HOUR_ROWS = [
  [1, 2, 3, 4, 5, 6],
  [7, 8, 9, 10, 11, 12],
];
const MINUTE_ROWS = [
  [0, 5, 10, 15, 20, 25],
  [30, 35, 40, 45, 50, 55],
];
const PERIODS: readonly Period[] = ['AM', 'PM'];
/** What the first tap builds on when no time is set yet. */
const STARTING_TIME: ClockTime = { hour: 9, minute: 0, period: 'AM' };

type Props = {
  /** 24-hour 'HH:MM', or '' for none. */
  value: string;
  /** Called with 24-hour 'HH:MM' on every tap. */
  onChange: (time: string) => void;
  onDone: () => void;
  testID: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Hour, minutes (5-minute steps) and AM/PM, shown in place under a time field. No approved design
 * exists; an in-app picker with a 12-hour clock was chosen (user decision 2026-12-05). Looks like
 * CalendarMonth: selected is an ivory surface with dark text, every choice a 48 dp target. A stored
 * time between the steps (e.g. 8:07) selects no minute and is kept until a minute is tapped.
 */
export function TimePanel({ value, onChange, onDone, testID }: Props) {
  const chosen = toClockTime(value);
  const pick = (part: Partial<ClockTime>) => onChange(fromClockTime({ ...(chosen ?? STARTING_TIME), ...part }));

  const option = (key: string, text: string, spoken: string, selected: boolean, onPress: () => void) => (
    <PressableOpacity
      key={key}
      onPress={onPress}
      accessibilityLabel={spoken}
      accessibilityState={{ selected }}
      testID={`${testID}-${key}`}
      className={`min-h-touch flex-1 items-center justify-center rounded-card ${selected ? 'bg-ivory-primary' : ''}`}>
      <AppText variant={selected ? 'labelEmphasis' : 'label'} tone={selected ? 'dark' : 'white'}>
        {text}
      </AppText>
    </PressableOpacity>
  );

  return (
    <View testID={testID} className="rounded-card border border-border bg-card" style={{ padding: spacing.grid, gap: spacing.grid }}>
      <View>
        <AppText variant="caption" tone="secondary" accessibilityRole="header">
          Hour
        </AppText>
        {HOUR_ROWS.map((row) => (
          <View key={row[0]} className="flex-row">
            {row.map((h) => option(`hour-${h}`, String(h), `Hour ${h}`, chosen?.hour === h, () => pick({ hour: h })))}
          </View>
        ))}
      </View>
      <View>
        <AppText variant="caption" tone="secondary" accessibilityRole="header">
          Minutes
        </AppText>
        {MINUTE_ROWS.map((row) => (
          <View key={row[0]} className="flex-row">
            {row.map((m) => option(`minute-${pad(m)}`, pad(m), `${m} minutes`, chosen?.minute === m, () => pick({ minute: m })))}
          </View>
        ))}
      </View>
      <View className="flex-row border-t border-border" style={{ gap: spacing.grid, paddingTop: spacing.grid }}>
        {PERIODS.map((p) => option(p.toLowerCase(), p, p, chosen?.period === p, () => pick({ period: p })))}
      </View>
      <Button label="Done" variant="dark" radius="full" onPress={onDone} testID={`${testID}-done`} />
    </View>
  );
}
