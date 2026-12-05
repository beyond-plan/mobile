import { useState } from 'react';
import { Image, View } from 'react-native';

import { initials } from '@/lib/initials';
import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';

type Props = {
  name: string;
  /** Link to the photo; initials are shown without one, or if it fails to load. */
  photoUrl: string | null;
  size?: number;
  testID?: string;
};

/** A person's photo in a circle, or their initials on ivory. Sizes are PROVISIONAL. */
export function Avatar({ name, photoUrl, size = provisional.avatar.size, testID }: Props) {
  // Remembers which link failed, so a new photo gets its own attempt.
  const [failed, setFailed] = useState<string | null>(null);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (photoUrl && photoUrl !== failed) {
    return (
      <Image
        source={{ uri: photoUrl }}
        onError={() => setFailed(photoUrl)}
        resizeMode="cover"
        accessibilityLabel={`${name} photo`}
        testID={testID ? `${testID}-photo` : undefined}
        style={circle}
      />
    );
  }
  return (
    <View className="items-center justify-center bg-ivory-primary" style={circle} testID={testID ? `${testID}-initials` : undefined} aria-hidden>
      <AppText variant={size > provisional.avatar.size ? 'figure' : 'labelEmphasis'} tone="dark">
        {initials(name)}
      </AppText>
    </View>
  );
}
