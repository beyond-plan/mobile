import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Screen } from '@/components/ui';
import { UnderTabsContext } from '@/lib/underTabs';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 24, left: 0, right: 0, bottom: 48 } };

const footerPadding = () => {
  const footer = screen.getByTestId('screen-footer');
  return StyleSheet.flatten(footer.props.style)?.paddingBottom;
};

describe('Screen and the phone’s own buttons', () => {
  it('lifts a pinned button above the navigation buttons when there is no tab bar', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen footer={<Text testID="footer-content">Save</Text>}>
          <Text>Body</Text>
        </Screen>
      </SafeAreaProvider>,
    );
    expect(footerPadding()).toBe(20 + 48);
  });

  it('leaves it to the tab bar when shown under one', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <UnderTabsContext.Provider value>
          <Screen footer={<Text testID="footer-content">Save</Text>}>
            <Text>Body</Text>
          </Screen>
        </UnderTabsContext.Provider>
      </SafeAreaProvider>,
    );
    expect(footerPadding()).toBeUndefined();
  });

  it('keeps the end of a scrolling page clear too', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen testID="plain">
          <Text>Body</Text>
        </Screen>
      </SafeAreaProvider>,
    );
    const scroll = screen.getByTestId('screen-scroll');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingBottom).toBe(20 + 48);
  });
});
