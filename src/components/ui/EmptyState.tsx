import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { IconWell } from './IconWell';

type Props = {
  icon: LucideIcon;
  title: string;
  body?: string;
  /** Put on the title. */
  testID?: string;
  /** Actions under the text. */
  children?: ReactNode;
};

/** What a list shows when it has nothing in it yet. */
export function EmptyState({ icon, title, body, testID, children }: Props) {
  return (
    <View className="items-center rounded-card border border-border" style={{ gap: spacing.grid, padding: provisional.layout.section }}>
      <IconWell icon={icon} size={provisional.iconWellLarge} />
      <AppText variant="heading" className="text-center" testID={testID}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="label" tone="secondary" className="text-center">
          {body}
        </AppText>
      ) : null}
      {children ? <View className="self-stretch" style={{ gap: provisional.layout.group, marginTop: spacing.grid }}>{children}</View> : null}
    </View>
  );
}
