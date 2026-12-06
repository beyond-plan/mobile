import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'jenny.onboarding.seen';

/** Whether the intro pages have been shown on this phone. If storage can't be read, say yes: never trap anyone in the intro. */
export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return true;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch (error) {
    console.warn("Couldn't remember that the intro was shown:", error);
  }
}
