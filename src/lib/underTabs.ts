import { createContext } from 'react';

/**
 * True for screens shown with the bottom tab bar, which already keeps clear of the phone's own buttons.
 * Every other screen has to leave that room itself (src/components/ui/Screen.tsx).
 */
export const UnderTabsContext = createContext(false);
