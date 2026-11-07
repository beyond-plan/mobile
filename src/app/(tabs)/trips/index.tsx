import { IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell } from '@/components/ui/icons';

// PLACEHOLDER: Trips list has no approved reference yet. Tab destination only; no content invented.
export default function TripsRoute() {
  return (
    <Screen
      testID="trips-placeholder"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" />} />}>
      <TitleBlock title="Trips" subtitle="Placeholder: no approved design yet." />
    </Screen>
  );
}
