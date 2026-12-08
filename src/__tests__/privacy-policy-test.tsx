import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PRIVACY_POLICY, PRIVACY_POLICY_BLANKS, PRIVACY_POLICY_EFFECTIVE } from '@/content/privacyPolicy';
import { PrivacyPolicyScreen } from '@/features/legal/PrivacyPolicyScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const fullText = [PRIVACY_POLICY_EFFECTIVE, ...PRIVACY_POLICY.flatMap((s) => [s.heading, ...s.paragraphs])].join('\n');

describe('privacy policy text', () => {
  it('lists exactly the [BLANKS] that appear in the text, so none is missed when filling them in', () => {
    const found = [...new Set(fullText.match(/\[[A-Z][A-Z ]+\]/g) ?? [])];
    expect([...found].sort()).toEqual([...PRIVACY_POLICY_BLANKS].sort());
  });

  it('describes what the app actually does with trip data and providers', () => {
    expect(fullText).toContain('Mumbai, India (ap-south-1)');
    expect(fullText).toContain('expire after one minute');
    expect(fullText).toContain('An invite link works for 7 days');
    expect(fullText).toContain('We do not track how you use the app');
    expect(fullText).toContain('deleted after 90 days');
    expect(fullText).toContain('Profile → Delete account');
    expect(fullText).toContain('handed to the member who joined first');
  });
});

describe('PrivacyPolicyScreen', () => {
  it('shows every section and goes back', async () => {
    const onBack = jest.fn();
    await renderScreen(<PrivacyPolicyScreen onBack={onBack} />);
    for (const section of PRIVACY_POLICY) expect(screen.getByText(section.heading)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('privacy-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('is linked from Profile', async () => {
    const onOpenPrivacy = jest.fn();
    await renderScreen(<ProfileScreen onSignOut={jest.fn()} signingOut={false} errorMessage={null} onOpenPrivacy={onOpenPrivacy} />);
    await fireEvent.press(screen.getByTestId('profile-privacy'));
    expect(onOpenPrivacy).toHaveBeenCalledTimes(1);
  });
});
