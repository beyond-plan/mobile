import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { AnnouncedText, AppText, Button, Screen, TitleBlock } from '@/components/ui';

/** Quiet blocks where the content is about to appear. */
export function Placeholders() {
  return (
    <View aria-hidden style={{ gap: provisional.layout.group }}>
      {[provisional.placeholder.large, provisional.placeholder.small, provisional.placeholder.small].map((height, i) => (
        <View key={i} className="rounded-card bg-card" style={{ height }} />
      ))}
    </View>
  );
}

/**
 * Loading/error screens for routes that fetch live data. Undesigned states, so plain text and the
 * existing dark Button only, same as the Trip Overview route's original inline versions.
 */
export function LoadingScreen({ title, testID }: { title: string; testID: string }) {
  return (
    <Screen testID={testID}>
      <TitleBlock title={title} />
      <AppText variant="label" tone="secondary">
        Loading…
      </AppText>
      <Placeholders />
    </Screen>
  );
}

export function ErrorScreen({
  title,
  message,
  actionLabel,
  onAction,
  testID,
}: {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
  testID: string;
}) {
  return (
    <Screen testID={testID}>
      <TitleBlock title={title} />
      <AnnouncedText variant="label" tone="secondary" testID={`${testID}-message`}>
        {message}
      </AnnouncedText>
      <Button label={actionLabel} variant="dark" onPress={onAction} testID={`${testID}-action`} />
    </Screen>
  );
}
