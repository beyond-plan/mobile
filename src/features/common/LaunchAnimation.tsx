import { useCallback, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { colors } from '@/theme/tokens';

const MASCOT = require('../../../assets/images/tomo-mascot.png');
const WORDMARK = require('../../../assets/images/tomo-wordmark.png');

/** Picture sizes in dp; widths follow the trimmed pictures (560 × 547 and 560 × 151). */
const MASCOT_WIDTH = 176;
const MASCOT_HEIGHT = Math.round((MASCOT_WIDTH * 547) / 560);
const WORDMARK_WIDTH = 132;
const WORDMARK_HEIGHT = Math.round((WORDMARK_WIDTH * 151) / 560);

/** How long the intro lasts, in milliseconds: the full version, and the calm one for people who reduce motion. */
export const LAUNCH_ANIMATION_MS = 2300;
export const LAUNCH_ANIMATION_CALM_MS = 1000;
const FADE_OUT_MS = 350;

type Props = {
  /** Called once, when the first frame is laid out, so the still launch picture can be removed without a flash. */
  onReady?: () => void;
  /** Called when the intro is over (or tapped), so it can be removed. */
  onDone: () => void;
};

/**
 * The launch animation (user decision 2026-12-16, new Route Buddy artwork): the mascot pops in, takes a few
 * happy steps, and the name slides up under it, then it all fades into the app. It plays on every launch for about
 * two seconds and can be skipped by tapping. People who reduce motion get a plain fade. Drawn in code from two
 * pictures, so no animation file is needed.
 */
export function LaunchAnimation({ onReady, onDone }: Props) {
  const calm = useReducedMotion();
  const total = calm ? LAUNCH_ANIMATION_CALM_MS : LAUNCH_ANIMATION_MS;
  const done = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onDoneRef.current();
  }, []);

  const screen = useSharedValue(1);
  const mascotIn = useSharedValue(0);
  const pop = useSharedValue(calm ? 1 : 0.55);
  const step = useSharedValue(0);
  const nameIn = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    mascotIn.value = withTiming(1, { duration: calm ? 300 : 260, easing: ease });
    nameIn.value = withDelay(calm ? 200 : 650, withTiming(1, { duration: calm ? 300 : 420, easing: ease }));
    if (!calm) {
      pop.value = withSpring(1, { damping: 9, stiffness: 140 });
      // Three quick steps: a tilt one way, then the other.
      step.value = withDelay(380, withRepeat(withSequence(withTiming(1, { duration: 190 }), withTiming(-1, { duration: 190 })), 3, false, () => {
        step.value = withTiming(0, { duration: 140 });
      }));
    }
    screen.value = withDelay(total - FADE_OUT_MS, withTiming(0, { duration: FADE_OUT_MS }));
    const timer = setTimeout(finish, total);
    return () => clearTimeout(timer);
    // The intro runs once for as long as it is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));
  const mascotStyle = useAnimatedStyle(() => ({
    opacity: mascotIn.value,
    transform: [{ translateY: -Math.abs(step.value) * 10 }, { rotate: `${step.value * 5}deg` }, { scale: pop.value }],
  }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: nameIn.value, transform: [{ translateY: (1 - nameIn.value) * 14 }] }));

  return (
    <Animated.View
      testID="launch-animation"
      onLayout={onReady}
      style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, backgroundColor: colors.background }, screenStyle]}>
      <Pressable accessibilityRole="image" accessibilityLabel="Tomo" onPress={finish} testID="launch-animation-skip" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: 20 }}>
          <Animated.Image source={MASCOT} accessible={false} resizeMode="contain" style={[{ width: MASCOT_WIDTH, height: MASCOT_HEIGHT }, mascotStyle]} />
          <Animated.Image source={WORDMARK} accessible={false} resizeMode="contain" style={[{ width: WORDMARK_WIDTH, height: WORDMARK_HEIGHT }, nameStyle]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}
