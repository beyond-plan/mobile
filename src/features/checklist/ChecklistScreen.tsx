import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, Icon, IconButton, PressableOpacity, ProgressBar, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Circle, CircleCheck } from '@/components/ui/icons';
import type { ChecklistItem } from '@/data/checklist';
import { percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type ChecklistScreenProps = {
  destination: string;
  items: readonly ChecklistItem[];
  /** Items with a save in flight; they ignore taps until it finishes. */
  busyIds: ReadonlySet<string>;
  newLabel: string;
  onNewLabelChange: (value: string) => void;
  newLabelError: string | null;
  adding: boolean;
  onAdd: () => void;
  onToggle: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  errorMessage: string | null;
  onBack: () => void;
};

/**
 * A trip's checklist. No approved design exists; built from existing components in the Create Trip
 * style (user decision 2026-12-03). Tap an item to tick it off; Circle/CircleCheck show its state
 * (added to the icon set for this, 2026-12-03). Remove asks for a second tap on the same row.
 */
export function ChecklistScreen({
  destination,
  items,
  busyIds,
  newLabel,
  onNewLabelChange,
  newLabelError,
  adding,
  onAdd,
  onToggle,
  onRemove,
  errorMessage,
  onBack,
}: ChecklistScreenProps) {
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const doneCount = items.filter((i) => i.done).length;

  return (
    <Screen
      testID="checklist-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="checklist-back" />} />}>
      <TitleBlock title="Trip checklist" subtitle={`Your ${destination} trip.`} />

      {items.length > 0 ? (
        <View style={{ gap: spacing.grid }}>
          <AppText variant="caption" testID="checklist-progress">
            {doneCount} of {items.length} done
          </AppText>
          <ProgressBar
            value={doneCount / items.length}
            accessibilityLabel={`Checklist: ${doneCount} of ${items.length} done, ${percentFloor(doneCount, items.length)} percent`}
          />
        </View>
      ) : null}

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="checklist-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View style={{ gap: spacing.grid }}>
        <TextField
          label="Add an item"
          labelVariant="labelEmphasis"
          labelTone="white"
          placeholder="e.g. Book travel insurance"
          value={newLabel}
          onChangeText={onNewLabelChange}
          autoCapitalize="sentences"
          editable={!adding}
          error={newLabelError ?? undefined}
          onSubmitEditing={onAdd}
          returnKeyType="done"
          testID="checklist-new-label"
        />
        <Button label="Add to checklist" variant="dark" onPress={onAdd} loading={adding} testID="checklist-add" />
      </View>

      {items.length === 0 ? (
        // Empty state is undesigned: plain secondary text only.
        <AppText variant="label" tone="secondary" testID="checklist-empty">
          Nothing on the checklist yet.
        </AppText>
      ) : (
        <View style={{ gap: spacing.grid }}>
          {items.map((item) => {
            const busy = busyIds.has(item.id);
            const confirming = confirmingRemoveId === item.id;
            return (
              <Card key={item.id} surface="dark" testID={`checklist-item-${item.id}`}>
                <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                  <PressableOpacity
                    onPress={busy ? undefined : () => onToggle(item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.done, disabled: busy }}
                    accessibilityLabel={item.label}
                    testID={`checklist-toggle-${item.id}`}
                    className="min-h-touch flex-1 flex-row items-center"
                    style={{ gap: spacing.grid }}>
                    <Icon icon={item.done ? CircleCheck : Circle} tone={item.done ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.size} />
                    <AppText variant="body" tone={item.done ? 'secondary' : 'white'} className="flex-1">
                      {item.label}
                    </AppText>
                  </PressableOpacity>
                  <AppText
                    variant="label"
                    tone={confirming ? 'white' : 'secondary'}
                    accessibilityRole="button"
                    accessibilityLabel={confirming ? `Confirm removing ${item.label}` : `Remove ${item.label}`}
                    onPress={
                      busy
                        ? undefined
                        : () => {
                            if (confirming) {
                              setConfirmingRemoveId(null);
                              onRemove(item.id);
                            } else {
                              setConfirmingRemoveId(item.id);
                            }
                          }
                    }
                    testID={`checklist-remove-${item.id}`}>
                    {confirming ? 'Tap to remove' : 'Remove'}
                  </AppText>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
