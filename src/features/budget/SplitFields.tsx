import { View } from 'react-native';

import { AnnouncedText, AppText, Card, Icon, PressableOpacity } from '@/components/ui';
import { Circle, CircleCheck } from '@/components/ui/icons';
import type { Person } from '@/data/people';
import type { ExpenseSplit } from '@/data/splits';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type SplitFieldsProps = {
  /** Everyone who can be named: the trip's travellers, plus anyone already named who has left. */
  people: readonly Person[];
  /** Null: not split. */
  value: ExpenseSplit | null;
  /** Each ticked person's part, formatted. Empty until the amount is valid. */
  shareLabels: ReadonlyMap<string, string>;
  onToggleSplit: () => void;
  onPaidByChange: (id: string) => void;
  onToggleMember: (id: string) => void;
  error?: string;
};

type RowProps = {
  label: string;
  detail?: string;
  checked: boolean;
  role: 'checkbox' | 'radio';
  accessibilityLabel: string;
  onPress?: () => void;
  testID: string;
};

function CheckRow({ label, detail, checked, role, accessibilityLabel, onPress, testID }: RowProps) {
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={detail ? `${accessibilityLabel}, ${detail}` : accessibilityLabel}
      accessibilityState={{ checked }}
      testID={testID}
      className="min-h-touch flex-row items-center"
      style={{ gap: spacing.grid }}>
      <Icon icon={checked ? CircleCheck : Circle} tone={checked ? 'white' : 'secondaryText'} size={provisional.icon.smallSize} />
      <AppText variant="label" className="flex-1">
        {label}
      </AppText>
      {detail ? <AppText variant="labelEmphasis">{detail}</AppText> : null}
    </PressableOpacity>
  );
}

/**
 * "Split this expense", who paid, and who shares it equally (user decisions 2026-12-05). Off until
 * turned on. Read-only for someone else's expense: nothing can be pressed.
 */
export function SplitFields({
  people,
  value,
  shareLabels,
  onToggleSplit,
  onPaidByChange,
  onToggleMember,
  error,
  readOnly,
}: SplitFieldsProps & { readOnly: boolean }) {
  const press = (action: () => void) => (readOnly ? undefined : action);
  if (readOnly && !value) return null;

  return (
    <View style={{ gap: spacing.grid }} testID="expense-form-split">
      <CheckRow
        label="Split this expense"
        accessibilityLabel="Split this expense"
        role="checkbox"
        checked={value !== null}
        onPress={press(onToggleSplit)}
        testID="expense-form-split-toggle"
      />
      {value ? (
        <>
          <AppText variant="labelEmphasis">Paid by</AppText>
          <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
            {people.map((p) => (
              <CheckRow
                key={p.id}
                label={p.name}
                accessibilityLabel={`${p.name} paid`}
                role="radio"
                checked={value.paidBy === p.id}
                onPress={press(() => onPaidByChange(p.id))}
                testID={`expense-form-paid-by-${p.id}`}
              />
            ))}
          </Card>
          <AppText variant="labelEmphasis">Split equally between</AppText>
          <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
            {people.map((p) => (
              <CheckRow
                key={p.id}
                label={p.name}
                detail={shareLabels.get(p.id)}
                accessibilityLabel={`Share with ${p.name}`}
                role="checkbox"
                checked={value.between.includes(p.id)}
                onPress={press(() => onToggleMember(p.id))}
                testID={`expense-form-share-${p.id}`}
              />
            ))}
          </Card>
          {error ? (
            <AnnouncedText variant="caption" tone="negative" testID="expense-form-split-error">
              {error}
            </AnnouncedText>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
