import { Button, Screen, TitleBlock } from '@/components/ui';

type Props = { onUpdate: () => void; onEmergencyCard?: () => void };

/**
 * Shown when this version is older than the minimum we allow. The emergency card stays reachable: an update
 * must never stand between someone and a local emergency number. No approved design; existing components.
 */
export function UpdateRequiredScreen({ onUpdate, onEmergencyCard }: Props) {
  return (
    <Screen testID="update-required-screen">
      <TitleBlock title="Please update Tomo" subtitle="This version no longer works properly. Your trips are safe: update and carry on where you left off." />
      <Button label="Update" onPress={onUpdate} testID="update-required-update" />
      {onEmergencyCard ? <Button label="Emergency card" variant="dark" onPress={onEmergencyCard} testID="update-required-emergency" /> : null}
    </Screen>
  );
}
