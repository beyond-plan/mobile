import { Text, type TextProps } from 'react-native';

import { provisional } from '@/theme/provisional';

import { PressableOpacity } from './PressableOpacity';

/**
 * Text variants. Weight assignments are APPROVED (F6 review):
 * - Manrope 700: screen titles, prominent financial figures
 * - Manrope 600: section and card headings (and secondary financial figures)
 * - Inter 400: supporting text
 * - Inter 500: controls
 * - Inter 600: emphasised labels
 * Sizes and line heights are PROVISIONAL (see src/theme/provisional.ts).
 * No variant truncates: text wraps unless a caller explicitly opts out.
 */
const variants = {
  screenTitle: { font: 'font-manrope-bold', size: provisional.type.screenTitle },
  display: { font: 'font-manrope-bold', size: provisional.type.display },
  title: { font: 'font-manrope-bold', size: provisional.type.title },
  heading: { font: 'font-manrope-bold', size: provisional.type.heading },
  amountHero: { font: 'font-manrope-bold', size: provisional.type.amountHero },
  overline: { font: 'font-inter-semibold uppercase', size: provisional.type.overline },
  figureLarge: { font: 'font-manrope-bold', size: provisional.type.figureLarge },
  figure: { font: 'font-manrope-bold', size: provisional.type.figure },
  sectionHeading: { font: 'font-manrope-semibold', size: provisional.type.sectionHeading },
  cardHeading: { font: 'font-manrope-semibold', size: provisional.type.cardHeading },
  tripEssentialTitle: { font: 'font-manrope-semibold', size: provisional.type.tripEssentialTitle },
  tripEssentialValue: { font: 'font-inter', size: provisional.type.tripEssentialValue },
  tripOverviewActionLabel: { font: 'font-inter-semibold', size: provisional.type.tripOverviewActionLabel },
  heroHeading: { font: 'font-manrope-semibold', size: provisional.type.heroHeading },
  figureSmall: { font: 'font-manrope-semibold', size: provisional.type.figureSmall },
  figureCompact: { font: 'font-manrope-bold', size: provisional.type.figureCompact },
  figureMetric: { font: 'font-manrope-semibold', size: provisional.type.figureMetric },
  body: { font: 'font-inter', size: provisional.type.body },
  label: { font: 'font-inter', size: provisional.type.label },
  caption: { font: 'font-inter', size: provisional.type.caption },
  control: { font: 'font-inter-medium', size: provisional.type.control },
  labelEmphasis: { font: 'font-inter-semibold', size: provisional.type.labelEmphasis },
  filterLabel: { font: 'font-inter-medium', size: provisional.type.filterLabel },
  filterLabelSelected: { font: 'font-inter-semibold', size: provisional.type.filterLabel },
} as const;

const tones = {
  white: 'text-white',
  secondary: 'text-secondary',
  dark: 'text-dark',
  ivory: 'text-ivory-primary',
  positive: 'text-positive',
  negative: 'text-negative',
} as const;

export type TextVariant = keyof typeof variants;
export type TextTone = keyof typeof tones;

type Props = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
};

/**
 * Text that is a control (it has an `onPress` prop, even an undefined one while busy) sits inside the
 * shared PressableOpacity at the approved 48 dp minimum touch height, vertically centred, so a one-line
 * link is still easy to hit. The press handler, role, label, state and testID move to that wrapper; the
 * text looks the same. With `onPress={undefined}` the wrapper keeps its height but isn't interactive,
 * so the layout doesn't jump while a screen is busy.
 */
export function AppText({ variant = 'body', tone = 'white', className, style, ...rest }: Props) {
  const v = variants[variant];
  const textClassName = `${v.font} ${tones[tone]} ${className ?? ''}`;
  const tracking = variant === 'overline' ? { letterSpacing: provisional.layout.overlineTracking } : null;
  const textStyle = [{ fontSize: v.size.fontSize, lineHeight: v.size.lineHeight }, tracking, style];

  if ('onPress' in rest) {
    const { onPress, accessibilityRole, accessibilityLabel, accessibilityState, testID, ...textProps } = rest;
    return (
      <PressableOpacity
        onPress={onPress ?? undefined}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        testID={testID}
        className="min-h-touch justify-center">
        <Text {...textProps} className={textClassName} style={textStyle} />
      </PressableOpacity>
    );
  }

  return <Text {...rest} className={textClassName} style={textStyle} />;
}
