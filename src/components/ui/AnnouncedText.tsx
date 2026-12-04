import { useEffect, type ComponentProps } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

import { AppText } from './AppText';

type Props = Omit<ComponentProps<typeof AppText>, 'children'> & {
  /** The message; screen readers speak it when it appears or changes. */
  children: string | null | undefined;
};

/**
 * AppText for messages that appear after an action (errors, "email sent"): looks identical, and
 * screen readers announce it, since a blind user can't see it appear. Android and web use a polite
 * live region (web renders it as aria-live); iOS has no live regions, so it's announced explicitly.
 */
export function AnnouncedText({ children, ...rest }: Props) {
  useEffect(() => {
    if (Platform.OS === 'ios' && children) AccessibilityInfo.announceForAccessibility(children);
  }, [children]);

  return (
    <AppText accessibilityLiveRegion="polite" {...rest}>
      {children}
    </AppText>
  );
}
