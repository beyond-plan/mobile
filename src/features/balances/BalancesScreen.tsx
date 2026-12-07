import { useState } from 'react';
import { View } from 'react-native';

import {
  AnnouncedText,
  AppText,
  Button,
  Card,
  IconButton,
  Screen,
  ScreenHeader,
  SectionHeader,
  TitleBlock,
  Avatar,
  Divider,
} from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type BalanceLine = { id: string; name: string; /** e.g. "Gets back ₹500" */ summary: string; /** Owed to them, or owed by them. */ tone?: 'positive' | 'negative' };
export type PaymentLine = {
  key: string;
  /** e.g. "You pay Asha ₹500" */
  text: string;
  /** Only the two people involved can record it. */
  canMark: boolean;
  /** Opens the payer's UPI app with this amount ready. Only when the person to pay has saved a UPI ID. */
  upiLink?: string;
  /** Why there is no UPI button, when the payer is in rupees. */
  upiHint?: string;
};
export type RepaymentLine = { id: string; text: string; dateLabel: string; canUndo: boolean };

export type BalancesScreenProps = {
  destination: string;
  /** False until some expense is split or a repayment is recorded. */
  started: boolean;
  people: readonly BalanceLine[];
  payments: readonly PaymentLine[];
  repayments: readonly RepaymentLine[];
  working: boolean;
  errorMessage: string | null;
  onPayUpi?: (link: string) => void;
  onMarkPaid: (key: string) => void;
  onUndo: (repaymentId: string) => void;
  onBack: () => void;
};

/**
 * Who owes whom on a trip. No approved design exists; Create Trip style (user decisions 2026-12-05).
 * No money moves here: "Pay with UPI" only opens the payer's own UPI app, and "Mark paid" records a payment made outside the app. Marking and undoing each
 * ask for a second tap.
 */
export function BalancesScreen({ destination, started, people, payments, repayments, working, errorMessage, onPayUpi, onMarkPaid, onUndo, onBack }: BalancesScreenProps) {
  const [confirming, setConfirming] = useState<string | null>(null);

  const action = (key: string, label: string, spoken: string, confirm: string, question: string, run: () => void, testID: string) =>
    confirming === key ? (
      <View style={{ gap: spacing.grid }}>
        <AppText variant="label">{question}</AppText>
        <Button
          label={confirm}
          onPress={() => {
            setConfirming(null);
            run();
          }}
          loading={working}
          testID={`${testID}-confirm`}
        />
        <Button label="Cancel" variant="dark" onPress={() => setConfirming(null)} disabled={working} testID={`${testID}-cancel`} />
      </View>
    ) : (
      <Button label={label} accessibilityLabel={spoken} variant="dark" onPress={() => setConfirming(key)} disabled={working} testID={testID} />
    );

  return (
    <Screen
      testID="balances-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={working ? undefined : onBack} testID="balances-back" />} />}>
      <TitleBlock title="Balances" subtitle={`Shared expenses on your ${destination} trip.`} />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="balances-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {!started ? (
        <AppText variant="label" tone="secondary" testID="balances-empty">
          Nothing is split yet. Turn on &quot;Split this expense&quot; when you add or edit one.
        </AppText>
      ) : (
        <>
          <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
            {people.map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <View className="flex-row items-center" style={{ gap: provisional.layout.group, paddingVertical: provisional.layout.group }} testID={`balance-${p.id}`}>
                  <Avatar name={p.name.replace(/ \(you\)$/, '')} photoUrl={null} />
                  <View className="flex-1">
                    <AppText variant="labelEmphasis">{p.name}</AppText>
                    <AppText variant="label" tone={p.tone ?? 'secondary'}>
                      {p.summary}
                    </AppText>
                  </View>
                </View>
              </View>
            ))}
          </Card>

          <View style={{ gap: spacing.grid }}>
            <SectionHeader title="To settle up" />
            {payments.length === 0 ? (
              <AppText variant="label" tone="secondary" testID="balances-settled">
                All settled up.
              </AppText>
            ) : (
              payments.map((p) => (
                <Card key={p.key} surface="dark" testID={`payment-${p.key}`}>
                  <View style={{ gap: spacing.grid }}>
                    <AppText variant="body">{p.text}</AppText>
                    {p.upiLink && onPayUpi ? (
                      <Button label="Pay with UPI" accessibilityLabel={`Pay with UPI: ${p.text}`} onPress={() => onPayUpi(p.upiLink!)} disabled={working} testID={`payment-upi-${p.key}`} />
                    ) : null}
                    {p.upiHint ? (
                      <AppText variant="caption" tone="secondary" testID={`payment-upi-hint-${p.key}`}>
                        {p.upiHint}
                      </AppText>
                    ) : null}
                    {p.canMark
                      ? action(p.key, 'Mark paid', `Mark paid: ${p.text}`, 'Yes, it was paid', 'Record this as paid? No money moves in the app.', () => onMarkPaid(p.key), `payment-mark-${p.key}`)
                      : null}
                  </View>
                </Card>
              ))
            )}
          </View>

          {repayments.length > 0 ? (
            <View style={{ gap: spacing.grid }}>
              <SectionHeader title="Paid back" />
              {repayments.map((r) => (
                <Card key={r.id} surface="dark" testID={`repayment-${r.id}`}>
                  <View style={{ gap: spacing.grid }}>
                    <View>
                      <AppText variant="body">{r.text}</AppText>
                      <AppText variant="caption" tone="secondary">
                        {r.dateLabel}
                      </AppText>
                    </View>
                    {r.canUndo
                      ? action(r.id, 'Undo', `Undo: ${r.text}, ${r.dateLabel}`, 'Remove this record', 'Remove this record? The amount will be owed again.', () => onUndo(r.id), `repayment-undo-${r.id}`)
                      : null}
                  </View>
                </Card>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
