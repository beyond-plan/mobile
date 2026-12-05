import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

type Props = {
  /** Fraction 0..1 (clamped). */
  value: number;
  accessibilityLabel: string;
  /** 'negative' when the amount is over its limit. */
  tone?: 'ivory' | 'negative';
};

/** Linear progress on dark cards. Approved F6 mapping: track #333333, fill #F3E6DB. Height PROVISIONAL. */
export function ProgressBar({ value, accessibilityLabel, tone = 'ivory' }: Props) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const h = provisional.progressBar.height;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className="w-full overflow-hidden rounded-full bg-border"
      style={{ height: h }}>
      <View className={`h-full rounded-full ${tone === 'negative' ? 'bg-negative' : 'bg-ivory-primary'}`} style={{ width: `${clamped * 100}%` }} />
    </View>
  );
}
