import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { LAUNCH_ANIMATION_MS, LaunchAnimation } from '@/features/common/LaunchAnimation';

describe('launch animation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is announced as Tomo, tells the app when it is drawn, and ends by itself', async () => {
    const onReady = jest.fn();
    const onDone = jest.fn();
    await render(<LaunchAnimation onReady={onReady} onDone={onDone} />);
    expect(screen.getByLabelText('Tomo')).toBeTruthy();
    await fireEvent(screen.getByTestId('launch-animation'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } } });
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(LAUNCH_ANIMATION_MS + 50);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('can be skipped with a tap, and only finishes once', async () => {
    const onDone = jest.fn();
    await render(<LaunchAnimation onDone={onDone} />);
    await fireEvent.press(screen.getByTestId('launch-animation-skip'));
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(LAUNCH_ANIMATION_MS + 50);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
