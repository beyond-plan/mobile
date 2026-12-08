import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';

export type ReportProblemScreenProps = {
  message: string;
  onChange: (value: string) => void;
  error?: string;
  sending: boolean;
  sent: boolean;
  errorMessage: string | null;
  onSend: () => void;
  onBack: () => void;
};

/** Tell us what went wrong. No approved design; built like the UPI ID screen. */
export function ReportProblemScreen({ message, onChange, error, sending, sent, errorMessage, onSend, onBack }: ReportProblemScreenProps) {
  return (
    <Screen
      testID="report-problem-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={sending ? undefined : onBack} testID="report-problem-back" />} />}
      footer={
        sent ? (
          <Button label="Done" onPress={onBack} testID="report-problem-done" />
        ) : (
          <Button label="Send" onPress={onSend} loading={sending} testID="report-problem-send" />
        )
      }>
      <TitleBlock title="Report a problem" subtitle="What were you doing, and what happened instead?" />
      {sent ? (
        <AnnouncedText variant="body" testID="report-problem-thanks">
          Thanks, we’ve got it. If we need more detail we’ll email the address on your account.
        </AnnouncedText>
      ) : (
        <>
          {errorMessage ? (
            <AnnouncedText variant="caption" tone="negative" testID="report-problem-error">
              {errorMessage}
            </AnnouncedText>
          ) : null}
          <TextField label="Your message" value={message} onChangeText={onChange} multiline autoCapitalize="sentences" editable={!sending} error={error} testID="report-problem-input" />
          <AppText variant="caption" tone="secondary">
            Sent with your message: app version, phone type and the last error, if any, with the screen it happened on. Not your trips or documents. Please leave out passwords and card or ID numbers.
          </AppText>
        </>
      )}
    </Screen>
  );
}
