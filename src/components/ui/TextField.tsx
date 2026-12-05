import type { LucideIcon } from 'lucide-react-native';
import { TextInput, View, type TextInputProps } from 'react-native';

import tokens from '@/theme/tokens.json';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AnnouncedText } from './AnnouncedText';
import { AppText, type TextTone, type TextVariant } from './AppText';
import { Icon } from './Icon';

type Props = Pick<
  TextInputProps,
  | 'value'
  | 'onChangeText'
  | 'secureTextEntry'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'keyboardType'
  | 'textContentType'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'editable'
  | 'multiline'
> & {
  label: string;
  placeholder?: string;
  /** Leading icon inside the field (e.g. a destination pin, a calendar glyph). Omit for a plain field. */
  icon?: LucideIcon;
  /** Overrides the label's default (label/secondary) styling — e.g. Create Trip's bold white labels. */
  labelVariant?: TextVariant;
  labelTone?: TextTone;
  /**
   * Shown below the field when present. There is no approved semantic "error" color in the token
   * set (design-tokens.md explicitly says not to add one), so the error state is communicated by a
   * white (approved) border plus this message, not a fabricated red — flagged pending design review.
   */
  error?: string;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * NEW primitive — no approved reference covered form inputs when this was first built (see
 * docs/design/mobile/STATUS.md). Built only from approved tokens: dark card surface, 1 dp border,
 * Inter body text, 48 dp min height, 18 dp radius (same family as Card). The optional leading `icon`
 * and label overrides were added for the approved Create Trip mockup (2026-11-28); every existing
 * call site that doesn't pass them renders exactly as before.
 */
export function TextField({
  label,
  placeholder,
  icon,
  labelVariant = 'labelEmphasis',
  labelTone = 'white',
  error,
  accessibilityLabel,
  testID,
  multiline,
  ...rest
}: Props) {
  return (
    <View>
      <AppText variant={labelVariant} tone={labelTone} style={{ marginBottom: provisional.textField.labelGap }}>
        {label}
      </AppText>
      <View
        className={`min-h-touch flex-row items-center rounded-card border bg-card px-4 ${error ? 'border-negative' : 'border-border'}`}
        style={{ minHeight: provisional.control.height }}>
        {icon ? (
          <View style={{ marginRight: spacing.grid }}>
            <Icon icon={icon} tone="secondaryText" size={provisional.icon.smallSize} />
          </View>
        ) : null}
        <TextInput
          {...rest}
          multiline={multiline}
          // A taller box that fills from the top, for longer notes.
          style={multiline ? { minHeight: spacing.grid * 12, paddingVertical: spacing.grid, textAlignVertical: 'top' } : undefined}
          placeholder={placeholder}
          placeholderTextColor={tokens.colors.secondaryText}
          accessibilityLabel={accessibilityLabel ?? label}
          // Read again whenever the field is focused, not only when the error first appears.
          accessibilityHint={error}
          testID={testID}
          className="flex-1 font-inter text-white"
        />
      </View>
      {error ? (
        <AnnouncedText
          variant="caption"
          tone="negative"
          style={{ marginTop: provisional.textField.errorGap }}
          testID={testID ? `${testID}-error` : undefined}>
          {error}
        </AnnouncedText>
      ) : null}
    </View>
  );
}
