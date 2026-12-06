import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PHOTO_CREDITS } from '@/content/photoCredits';
import { PhotoCreditsScreen } from '@/features/legal/PhotoCreditsScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderUi = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const CREDITS = [
  { place: 'Jaipur', author: 'A. Photographer', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Jaipur.jpg' },
  { place: 'Delhi', author: 'Unknown photographer', license: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Delhi.jpg' },
];

describe('PhotoCreditsScreen', () => {
  it('lists each place with its photographer and licence, and opens the source on tap', async () => {
    const onOpenSource = jest.fn();
    await renderUi(<PhotoCreditsScreen onBack={jest.fn()} onOpenSource={onOpenSource} credits={CREDITS} />);
    expect(screen.getByText('A. Photographer · CC BY 4.0')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('credits-Jaipur'));
    expect(onOpenSource).toHaveBeenCalledWith(CREDITS[0].url);
  });

  it('goes back', async () => {
    const onBack = jest.fn();
    await renderUi(<PhotoCreditsScreen onBack={onBack} onOpenSource={jest.fn()} credits={CREDITS} />);
    await fireEvent.press(screen.getByTestId('credits-back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('only ever credits an https Wikimedia Commons page', () => {
    for (const c of PHOTO_CREDITS) expect(c.url).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
  });
});
