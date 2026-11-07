import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { provisional } from '@/theme/provisional';
import { colors } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  /** Fraction 0..1 (values outside are clamped), e.g. Actual ÷ Allocated. */
  value: number;
  /** Visible centre label, e.g. "55%". */
  label: string;
  /** Visible caption under the label, e.g. "Spent". */
  caption?: string;
  /** Text equivalent; the ring must not communicate the value by stroke alone. */
  accessibilityLabel: string;
  size?: number;
};

/**
 * Budget progress ring for ivory cards. Approved F6 mapping: track #FAF6EE, progress #111111.
 * Size and stroke width are PROVISIONAL.
 */
export function ProgressRing({
  value,
  label,
  caption,
  accessibilityLabel,
  size = provisional.ring.size,
}: Props) {
  const stroke = provisional.ring.strokeWidth;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      style={{ width: size, height: size }}
      className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.ivorySecondary} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.darkText}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clamped)}
          // Start at 12 o'clock, fill clockwise.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <AppText variant="figureSmall" tone="dark">
        {label}
      </AppText>
      {caption ? (
        <AppText variant="caption" tone="dark">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}
