import { View } from 'react-native';

import { AppText, Button, Card, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { HELP_TOPICS, SUPPORT_EMAIL, type HelpTopic } from '@/content/help';
import { spacing } from '@/theme/tokens';

type Props = { onBack: () => void; onReportProblem?: () => void; onEmailSupport?: (email: string) => void; topics?: readonly HelpTopic[]; supportEmail?: string };

/** Answers to common questions, then a way to write to us once a support address exists. No approved design; plain cards. */
export function HelpScreen({ onBack, onReportProblem, onEmailSupport, topics = HELP_TOPICS, supportEmail = SUPPORT_EMAIL }: Props) {
  return (
    <Screen
      testID="help-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="help-back" />} />}>
      <TitleBlock title="Help and support" subtitle="Quick answers about how Tomo works." />
      <View style={{ gap: spacing.grid }}>
        {topics.map((t, i) => (
          <Card key={t.question} surface="dark" testID={`help-topic-${i}`}>
            <AppText variant="labelEmphasis" accessibilityRole="header">
              {t.question}
            </AppText>
            <AppText variant="label" tone="secondary">
              {t.answer}
            </AppText>
          </Card>
        ))}
      </View>
      {onReportProblem ? <Button label="Report a problem" onPress={onReportProblem} testID="help-report" /> : null}
      {supportEmail && onEmailSupport ? (
        <Button label="Email support" variant="dark" onPress={() => onEmailSupport(supportEmail)} testID="help-email" />
      ) : null}
    </Screen>
  );
}
