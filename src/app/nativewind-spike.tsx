// F5 NativeWind compatibility spike. Temporary: removed in F8. Not a product screen.
// Colour values are the approved Prava tokens used as one-off test inputs; F6 moves them into tokens.ts.
// Prava is dark-theme only: no dark: variants. Each numbered block maps to a verification check.
import { SymbolView } from 'expo-symbols';

import { devOnly } from '@/lib/devOnly';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

// Icon colour is passed directly as a prop (approved token value), not via className.
const ICON_IVORY = '#F3E6DB';

function NativeWindSpike() {
  const [presses, setPresses] = useState(0);

  // Reanimated 4: opacity pulses between 0.4 and 1.0 every 1.2 s.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: 1200 }), -1, true);
  }, [progress]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.4 + progress.value * 0.6 }));

  return (
    <ScrollView className="flex-1 bg-[#0D0D0D]" contentContainerClassName="gap-4 p-6">
      {/* 1. Typography: 24px bold white */}
      <Text testID="spike-title" className="text-2xl font-bold text-[#FFFFFF]">
        1. NativeWind spike
      </Text>

      {/* 2. Card: #1A1A1A fill, 1px #333333 border, 16px radius, 16px padding */}
      <View testID="spike-card" className="rounded-2xl border border-[#333333] bg-[#1A1A1A] p-4">
        <Text testID="spike-card-text" className="text-base text-[#F3E6DB]">
          2. Card · ivory text · 16px radius
        </Text>
        <Text testID="spike-card-secondary" className="text-sm text-[#A5A5A5]">
          secondary grey text
        </Text>
      </View>

      {/* 3. Spacing: three 40px squares, 12px gap */}
      <View testID="spike-spacing" className="flex-row gap-3">
        <View testID="spike-square-1" className="h-10 w-10 rounded-md bg-[#F3E6DB]" />
        <View testID="spike-square-2" className="h-10 w-10 rounded-md bg-[#FAF6EE]" />
        <View testID="spike-square-3" className="h-10 w-10 rounded-md bg-[#F3E6DB]" />
      </View>

      {/* 4. Reanimated: Animated.View owns animation only; inner View owns className */}
      <Animated.View testID="spike-animated" style={pulse}>
        <View
          testID="spike-animated-inner"
          className="h-16 items-center justify-center rounded-xl bg-[#F3E6DB]">
          <Text className="font-semibold text-[#111111]">4. Pulsing ivory bar</Text>
        </View>
      </Animated.View>

      {/* 5. Icon colour passed directly from the approved token value */}
      <View testID="spike-icon" className="flex-row items-center gap-3">
        <SymbolView
          name={{ ios: 'airplane', android: 'flight', web: 'flight' }}
          size={32}
          tintColor={ICON_IVORY}
        />
        <Text className="text-[#FFFFFF]">5. Icon colour via token prop (ivory)</Text>
      </View>

      {/* 6. Interaction: Pressable with className styling and state update */}
      <Pressable
        testID="spike-button"
        accessibilityRole="button"
        onPress={() => setPresses((n) => n + 1)}
        className="items-center rounded-xl border border-[#333333] bg-[#1A1A1A] px-4 py-3">
        <Text testID="spike-button-label" className="font-semibold text-[#F3E6DB]">
          6. Pressed {presses} times
        </Text>
      </Pressable>
    </ScrollView>
  );
}

// Development builds only: production builds redirect this URL to Home.
export default devOnly(NativeWindSpike);
