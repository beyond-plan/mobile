import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ONBOARDING_PAGES } from '@/content/onboarding';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { hasSeenOnboarding, markOnboardingSeen } from '@/lib/onboarding';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (onFinish = jest.fn()) => render(<SafeAreaProvider initialMetrics={metrics}><OnboardingScreen pages={ONBOARDING_PAGES} onFinish={onFinish} /></SafeAreaProvider>);

describe('onboarding', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('remembers once the intro has been shown', async () => {
    expect(await hasSeenOnboarding()).toBe(false);
    await markOnboardingSeen();
    expect(await hasSeenOnboarding()).toBe(true);
  });

  it('steps through every page with Next, then finishes with Get started', async () => {
    const onFinish = jest.fn();
    await show(onFinish);
    for (const page of ONBOARDING_PAGES) {
      expect(screen.getByTestId('onboarding-title').props.children).toBe(page.title);
      if (page !== ONBOARDING_PAGES[ONBOARDING_PAGES.length - 1]) await fireEvent.press(screen.getByTestId('onboarding-next'));
    }
    expect(screen.getByText('Get started')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-skip')).toBeNull();
    expect(onFinish).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('onboarding-next'));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('lets you skip from the first page', async () => {
    const onFinish = jest.fn();
    await show(onFinish);
    await fireEvent.press(screen.getByTestId('onboarding-skip'));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
