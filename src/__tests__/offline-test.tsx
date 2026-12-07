import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Screen } from '@/components/ui';
import { cacheKey, clearOfflineCache, isConnectionError, loadCache, saveCache } from '@/lib/offlineCache';
import { describeSavedAt } from '@/lib/offlineStatus';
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
const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const KEY = cacheKey('user-1', 'trip:t1:itinerary');

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('offline cache', () => {
  it('saves and loads plain data, Maps and Sets', async () => {
    await saveCache(KEY, { name: 'Goa', spent: new Map([['2026-06-01', 500]]), tags: new Set(['beach']) }, 1000);
    const saved = await loadCache<{ name: string; spent: Map<string, number>; tags: Set<string> }>(KEY);
    expect(saved?.savedAt).toBe(1000);
    expect(saved?.data.name).toBe('Goa');
    expect(saved?.data.spent.get('2026-06-01')).toBe(500);
    expect(saved?.data.tags.has('beach')).toBe(true);
    expect(await loadCache(cacheKey('user-1', 'nothing'))).toBeNull();
  });

  it('keeps each person’s copies apart and clears only its own keys', async () => {
    await saveCache(cacheKey('user-1', 'home'), { a: 1 });
    await saveCache(cacheKey('user-2', 'home'), { a: 2 });
    await AsyncStorage.setItem('tomo.onboarding.seen', '1');
    expect((await loadCache<{ a: number }>(cacheKey('user-2', 'home')))?.data.a).toBe(2);
    await clearOfflineCache();
    expect(await loadCache(cacheKey('user-1', 'home'))).toBeNull();
    expect(await loadCache(cacheKey('user-2', 'home'))).toBeNull();
    expect(await AsyncStorage.getItem('tomo.onboarding.seen')).toBe('1');
  });

  it('tells connection failures from other errors', () => {
    expect(isConnectionError(new TypeError('Network request failed'))).toBe(true);
    expect(isConnectionError({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isConnectionError({ message: 'new row violates row-level security policy' })).toBe(false);
    expect(isConnectionError({ message: 'JWT expired' })).toBe(false);
  });

  it('describes when a copy was saved', () => {
    const now = new Date(2026, 5, 10, 15, 0).getTime();
    expect(describeSavedAt(new Date(2026, 5, 10, 9, 5).getTime(), now, 'en-US')).toBe('today at 9:05 AM');
    expect(describeSavedAt(new Date(2026, 5, 8, 18, 30).getTime(), now, 'en-US')).toBe('Jun 8 at 6:30 PM');
  });
});

function Harness({ load }: { load: () => Promise<string> }) {
  const { state } = useFocusLoad(load, 'Load failed.', KEY);
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <Screen>
        <Text testID="state">{state.status === 'ready' ? `ready:${state.data}${state.savedAt ? ':saved' : ''}` : state.status === 'error' ? `error:${state.message}` : 'loading'}</Text>
      </Screen>
    </SafeAreaProvider>
  );
}

async function mountAndFocus(load: () => Promise<string>) {
  await act(async () => {
    render(<Harness load={load} />);
    await flush();
  });
  await act(async () => {
    __runEffect();
    await flush();
    await flush();
  });
}

describe('useFocusLoad with a saved copy', () => {
  it('saves what loaded, and shows no notice while online', async () => {
    await mountAndFocus(() => Promise.resolve('Day 1'));
    expect(screen.getByTestId('state').props.children).toBe('ready:Day 1');
    expect(screen.queryByTestId('offline-notice')).toBeNull();
    expect((await loadCache<string>(KEY))?.data).toBe('Day 1');
  });

  it('shows the saved copy and says so when there is no connection', async () => {
    await saveCache(KEY, 'Day 1 (saved)');
    await mountAndFocus(() => Promise.reject(new TypeError('Network request failed')));
    expect(screen.getByTestId('state').props.children).toBe('ready:Day 1 (saved):saved');
    expect(screen.getByTestId('offline-notice').props.children).toMatch(/^No connection\. Showing what was saved .* other changes need a connection\.$/);
  });

  it('still shows an error with no saved copy, or when the failure is not about the connection', async () => {
    await mountAndFocus(() => Promise.reject(new TypeError('Network request failed')));
    expect(screen.getByTestId('state').props.children).toBe('error:Load failed.');
    expect(screen.queryByTestId('offline-notice')).toBeNull();
  });

  it('does not hide a real error behind an old copy', async () => {
    await saveCache(KEY, 'old');
    await mountAndFocus(() => Promise.reject({ message: 'permission denied for table trips' }));
    expect(screen.getByTestId('state').props.children).toBe('error:Load failed.');
  });
});
