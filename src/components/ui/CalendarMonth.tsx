import { useState } from 'react';
import { View } from 'react-native';

import { monthOf, monthWeeks, shiftMonth } from '@/lib/calendar';
import { formatMonthTitle, formatSpokenDate } from '@/lib/dateFormat';
import { localIsoDate } from '@/lib/tripStatus';
import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { ChevronLeft, ChevronRight } from './icons';
import { PressableOpacity } from './PressableOpacity';

// No central device-locale wiring exists yet; 'en-IN' matches every route.
const LOCALE = 'en-IN';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

type Props = {
  /** The chosen day ('YYYY-MM-DD'), or '' for none. */
  value: string;
  /** Days before `min` or after `max` are dimmed and can't be picked. */
  min?: string | null;
  max?: string | null;
  onSelect: (isoDate: string) => void;
  testID: string;
};

/** Opens on the chosen day's month; otherwise this month, moved inside the allowed range. */
function openingMonth(value: string, min: string | null | undefined, max: string | null | undefined): string {
  const inRange = (day: string) => (!min || day >= min) && (!max || day <= max);
  if (value && inRange(value)) return monthOf(value);
  const today = localIsoDate();
  if (min && today < min) return monthOf(min);
  if (max && today > max) return monthOf(max);
  return monthOf(today);
}

/**
 * One month of days, shown in place under a date field. No approved design exists; an in-app calendar
 * in the app's own style was chosen (user decision 2026-12-04). Selected day: ivory surface, dark text,
 * as in DaySelector; today has a border; days that can't be picked are dimmed. Every day is a 48 dp row.
 */
export function CalendarMonth({ value, min, max, onSelect, testID }: Props) {
  const [month, setMonth] = useState(() => openingMonth(value, min, max));
  const today = localIsoDate();
  const hasPrevious = !min || month > monthOf(min);
  const hasNext = !max || month < monthOf(max);
  const dimmed = { opacity: provisional.unavailableOpacity };

  return (
    <View testID={testID} className="rounded-card border border-border bg-card">
      <View className="flex-row items-center">
        <View style={hasPrevious ? undefined : dimmed}>
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel="Previous month"
            onPress={hasPrevious ? () => setMonth(shiftMonth(month, -1)) : undefined}
            testID={`${testID}-previous`}
          />
        </View>
        <AppText variant="labelEmphasis" className="flex-1 text-center" accessibilityLiveRegion="polite" testID={`${testID}-month`}>
          {formatMonthTitle(month, LOCALE)}
        </AppText>
        <View style={hasNext ? undefined : dimmed}>
          <IconButton
            icon={ChevronRight}
            accessibilityLabel="Next month"
            onPress={hasNext ? () => setMonth(shiftMonth(month, 1)) : undefined}
            testID={`${testID}-next`}
          />
        </View>
      </View>

      <View className="flex-row">
        {WEEKDAYS.map((day) => (
          <AppText key={day} variant="caption" tone="secondary" className="flex-1 text-center">
            {day}
          </AppText>
        ))}
      </View>

      {monthWeeks(month).map((week, index) => (
        <View key={index} className="flex-row">
          {week.map((day, column) => {
            if (!day) return <View key={column} className="flex-1" />;
            const selected = day === value;
            const allowed = (!min || day >= min) && (!max || day <= max);
            const number = (
              <AppText variant={selected ? 'labelEmphasis' : 'label'} tone={selected ? 'dark' : 'white'}>
                {Number(day.slice(8))}
              </AppText>
            );
            const className = `min-h-touch flex-1 items-center justify-center rounded-card ${
              selected ? 'bg-ivory-primary' : day === today ? 'border border-border' : ''
            }`;
            return allowed ? (
              <PressableOpacity
                key={day}
                onPress={() => onSelect(day)}
                accessibilityLabel={formatSpokenDate(day, LOCALE)}
                accessibilityState={{ selected }}
                testID={`${testID}-day-${day}`}
                className={className}>
                {number}
              </PressableOpacity>
            ) : (
              <View
                key={day}
                accessible
                accessibilityLabel={`${formatSpokenDate(day, LOCALE)}, unavailable`}
                accessibilityState={{ disabled: true }}
                testID={`${testID}-day-${day}`}
                className={className}
                style={dimmed}>
                {number}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
