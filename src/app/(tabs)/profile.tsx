import { IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell } from '@/components/ui/icons';

// PLACEHOLDER: Profile has no approved reference yet. Tab destination only; no content invented.
export default function ProfileRoute() {
  return (
    <Screen
      testID="profile-placeholder"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" />} />}>
      <TitleBlock title="Profile" subtitle="Placeholder: no approved design yet." />
    </Screen>
  );
}
