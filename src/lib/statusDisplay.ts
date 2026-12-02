import type { TripStatus } from '@/types/database';

export type StatusDisplay = { label: string; tone: 'emphasis' | 'muted' };

/**
 * PROVISIONAL mapping, status→display. Only 'upcoming' and 'planning' are evidenced by approved
 * references (docs/design/mobile/references): Home's sample trips show exactly those two, with
 * 'upcoming' = emphasis (ivory) and 'planning' = muted. 'active' and 'completed' are visible only as
 * Budget filter chip labels, never as a StatusPill example, so their tone is UNCONFIRMED — defaulted
 * to 'muted' (the least-emphasized treatment) rather than guessed as emphasis. Confirm before relying
 * on the 'active'/'completed' rows.
 */
const STATUS_DISPLAY: Record<TripStatus, StatusDisplay> = {
  upcoming: { label: 'Upcoming', tone: 'emphasis' },
  planning: { label: 'Planning', tone: 'muted' },
  active: { label: 'Active', tone: 'muted' },
  completed: { label: 'Completed', tone: 'muted' },
};

export function statusDisplay(status: TripStatus): StatusDisplay {
  return STATUS_DISPLAY[status];
}
