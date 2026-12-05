import { useState } from 'react';
import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, CardList, EmptyState, Icon, IconButton, PressableOpacity, ProgressBar, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Circle, CircleCheck, ClipboardCheck } from '@/components/ui/icons';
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
      <TitleBlock title="Trip checklist" overline={destination} />

      {items.length > 0 ? (
        <Card surface="dark" style={{ padding: spacing.screenMargin }}>
          <View style={{ gap: provisional.layout.group }}>
            <AppText variant="heading" testID="checklist-progress">
              {doneCount} of {items.length} done
            </AppText>
            <ProgressBar
              value={doneCount / items.length}
              accessibilityLabel={`Checklist: ${doneCount} of ${items.length} done, ${percentFloor(doneCount, items.length)} percent`}
            />
          </View>
        </Card>
      ) : null}

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="checklist-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View style={{ gap: provisional.layout.group }}>
        <TextField
          label="Add an item"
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
        <EmptyState icon={ClipboardCheck} title="Nothing on the checklist yet." testID="checklist-empty" />
      ) : (
        <CardList>
          {items.map((item) => {
            const busy = busyIds.has(item.id);
            const confirming = confirmingRemoveId === item.id;
            return (
              <View key={item.id} className="flex-row items-center" style={{ gap: provisional.layout.group, paddingVertical: spacing.grid / 2 }} testID={`checklist-item-${item.id}`}>
                <PressableOpacity
                  onPress={busy ? undefined : () => onToggle(item.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.done, disabled: busy }}
                  accessibilityLabel={item.label}
                  testID={`checklist-toggle-${item.id}`}
                  className="min-h-touch flex-1 flex-row items-center"
                  style={{ gap: provisional.layout.group }}>
                  <Icon icon={item.done ? CircleCheck : Circle} tone={item.done ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.size} />
                  <AppText variant="body" tone={item.done ? 'secondary' : 'white'} className={`flex-1 ${item.done ? 'line-through' : ''}`}>
                    {item.label}
                  </AppText>
                </PressableOpacity>
                <AppText
                  variant="labelEmphasis"
                  tone={confirming ? 'negative' : 'secondary'}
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
            );
          })}
        </CardList>
      )}
    </Screen>
  );
}
