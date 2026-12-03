/**
 * useFocusLoad (src/lib/useFocusLoad.ts) backs Home, Budget and live Itinerary. Same approach as
 * trips-route-test.tsx: capture the callback registered with useFocusEffect and invoke it directly to
 * simulate focus, rather than depending on React Navigation.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useFocusLoad } from '@/lib/useFocusLoad';

jest.mock('expo-router', () => {
  let effect: (() => void | (() => void)) | null = null;
  return {
    useFocusEffect: (cb: () => void | (() => void)) => {
      effect = cb;
    },
    __runEffect: () => effect?.(),
  };
});

const { __runEffect } = jest.requireMock('expo-router') as { __runEffect: () => void | (() => void) };

const flush = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

function Harness({ load }: { load: (() => Promise<string>) | null }) {
  const { state, retry, update } = useFocusLoad(load, 'Load failed.');
  return (
    <>
      <Text testID="state">{state.status === 'ready' ? `ready:${state.data}` : state.status === 'error' ? `error:${state.message}` : 'loading'}</Text>
      <Text testID="retry" onPress={retry}>
        Retry
      </Text>
      <Text testID="update" onPress={() => update((data) => `${data}+edited`)}>
        Update
      </Text>
    </>
  );
}

async function mount(load: (() => Promise<string>) | null) {
  await act(async () => {
    render(<Harness load={load} />);
    await flush();
  });
}

async function focus() {
  await act(async () => {
    __runEffect();
    await flush();
  });
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('loads on every focus, not just the first', async () => {
  const load = jest.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
  await mount(load);
  await focus();
  expect(screen.getByTestId('state').props.children).toBe('ready:first');
  await focus();
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId('state').props.children).toBe('ready:second');
});

it('shows the error message when loading fails, and retry loads again', async () => {
  const load = jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce('recovered');
  await mount(load);
  await focus();
  expect(screen.getByTestId('state').props.children).toBe('error:Load failed.');
  await act(async () => {
    fireEvent.press(screen.getByTestId('retry'));
    await flush();
  });
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId('state').props.children).toBe('ready:recovered');
});

it('waits without calling anything while load is null', async () => {
  await mount(null);
  await focus();
  expect(screen.getByTestId('state').props.children).toBe('loading');
});

it('ignores a result that arrives after the screen lost focus', async () => {
  let resolve: (value: string) => void = () => {};
  const load = jest.fn(() => new Promise<string>((r) => (resolve = r)));
  await mount(load);
  let cleanup: void | (() => void);
  await act(async () => {
    cleanup = __runEffect();
    await flush();
  });
  await act(async () => {
    (cleanup as () => void)();
    resolve('late');
    await flush();
  });
  expect(screen.getByTestId('state').props.children).toBe('loading');
});

it('updates loaded data in place without reloading, and does nothing before data has loaded', async () => {
  const load = jest.fn().mockResolvedValue('first');
  await mount(load);
  await act(async () => {
    fireEvent.press(screen.getByTestId('update'));
    await flush();
  });
  expect(screen.getByTestId('state').props.children).toBe('loading');
  await focus();
  await act(async () => {
    fireEvent.press(screen.getByTestId('update'));
    await flush();
  });
  expect(screen.getByTestId('state').props.children).toBe('ready:first+edited');
  expect(load).toHaveBeenCalledTimes(1);
});
