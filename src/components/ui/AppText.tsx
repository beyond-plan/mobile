import { Text, type TextProps } from 'react-native';

import { provisional } from '@/theme/provisional';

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
  tileTitle: { font: 'font-inter-semibold', size: provisional.type.tileTitle },
  tileHelper: { font: 'font-inter', size: provisional.type.tileHelper },
  filterLabel: { font: 'font-inter-medium', size: provisional.type.filterLabel },
  filterLabelSelected: { font: 'font-inter-semibold', size: provisional.type.filterLabel },
} as const;

const tones = {
  white: 'text-white',
  secondary: 'text-secondary',
  dark: 'text-dark',
  ivory: 'text-ivory-primary',
} as const;

export type TextVariant = keyof typeof variants;
export type TextTone = keyof typeof tones;

type Props = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
};

export function AppText({ variant = 'body', tone = 'white', className, style, ...rest }: Props) {
  const v = variants[variant];
  return (
    <Text
      {...rest}
      className={`${v.font} ${tones[tone]} ${className ?? ''}`}
      style={[{ fontSize: v.size.fontSize, lineHeight: v.size.lineHeight }, style]}
    />
  );
}
