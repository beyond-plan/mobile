import { View } from 'react-native';

import { isValidCalendarDate } from '@/lib/calendar';
import { formatDateWithYear } from '@/lib/dateFormat';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AnnouncedText } from './AnnouncedText';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { Calendar } from './icons';
import { PressableOpacity } from './PressableOpacity';

// No central device-locale wiring exists yet; 'en-IN' matches every route.
const LOCALE = 'en-IN';

type Props = {
  label: string;
  /** 'YYYY-MM-DD', or '' for none. */
  value: string;
  open: boolean;
  /** Omit while the field can't be changed. */
  onToggle?: () => void;
  error?: string;
  testID: string;
};

/**
 * The field that opens a CalendarMonth. Looks like TextField (bold white label, calendar icon), but
 * is pressed rather than typed into. The screen places the calendar, so two fields side by side can
 * share one full-width calendar underneath.
 */
export function DateInput({ label, value, open, onToggle, error, testID }: Props) {
  const shown = value && isValidCalendarDate(value) ? formatDateWithYear(value, LOCALE) : value;
  return (
    <View>
      <AppText variant="labelEmphasis" tone="white" style={{ marginBottom: provisional.textField.labelGap }}>
        {label}
      </AppText>
      <PressableOpacity
        onPress={onToggle}
        accessibilityLabel={`${label}: ${shown || 'not set'}`}
        accessibilityState={{ expanded: open }}
        accessibilityHint={error}
        testID={testID}
        className={`min-h-touch flex-row items-center rounded-card border bg-card px-4 ${error ? 'border-negative' : open ? 'border-white' : 'border-border'}`}
        style={{ gap: spacing.grid, minHeight: provisional.control.height }}>
        <Icon icon={Calendar} tone="secondaryText" size={provisional.icon.smallSize} />
        <AppText variant="control" tone={shown ? 'white' : 'secondary'} className="flex-1">
          {shown || 'Select date'}
        </AppText>
      </PressableOpacity>
      {error ? (
        <AnnouncedText variant="caption" tone="negative" style={{ marginTop: provisional.textField.errorGap }} testID={`${testID}-error`}>
          {error}
        </AnnouncedText>
      ) : null}
    </View>
  );
}
