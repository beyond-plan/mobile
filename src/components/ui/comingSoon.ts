/**
 * The "Coming soon" (unavailable) treatment for approved features not built yet (approved via chat
 * 2026-12-03; icon-only and shortcut variants 2026-12-04): dimmed to provisional.unavailableOpacity,
 * marked disabled for screen readers, no chevron, and this caption where there is room.
 */
export const COMING_SOON = 'Coming soon';

/** Accessible name for an unavailable control, e.g. "Notifications, coming soon". */
export const comingSoonLabel = (label: string) => `${label}, ${COMING_SOON.toLowerCase()}`;
