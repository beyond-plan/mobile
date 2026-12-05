import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { Card } from './Card';
import { Divider } from './Divider';

type Props = { children: ReactNode; testID?: string };

/** Rows grouped in one dark card with a rule between them. */
export function CardList({ children, testID }: Props) {
  return (
    <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }} testID={testID}>
      {Children.toArray(children).map((child, i) => (
        <View key={i}>
          {i > 0 ? <Divider /> : null}
          {child}
        </View>
      ))}
    </Card>
  );
}
