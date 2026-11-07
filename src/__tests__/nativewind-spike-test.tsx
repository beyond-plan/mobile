import { fireEvent, render, screen } from '@testing-library/react-native';

import NativeWindSpike from '@/app/nativewind-spike';

// F5 spike (temporary, removed in F8): the NativeWind JSX transform and Reanimated
// render under jest-expo, and the Pressable interaction updates state.
describe('NativeWindSpike', () => {
  it('renders every check block', async () => {
    await render(<NativeWindSpike />);

    for (const id of [
      'spike-title',
      'spike-card',
      'spike-spacing',
      'spike-animated',
      'spike-animated-inner',
      'spike-icon',
      'spike-button',
    ]) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
  });

  it('updates the press counter', async () => {
    await render(<NativeWindSpike />);

    await fireEvent.press(screen.getByTestId('spike-button'));
    await fireEvent.press(screen.getByTestId('spike-button'));

    expect(screen.getByText('6. Pressed 2 times')).toBeTruthy();
  });
});
