/**
 * SAMPLE DATA — F6 DESIGN-SYSTEM GALLERY ONLY.
 * Illustrative values for reviewing components. Not production data, not product rules, and not
 * imported by any product screen. Remove with the gallery.
 */
import {
  BedDouble,
  BriefcaseBusiness,
  CalendarDays,
  Coffee,
  ContactRound,
  House,
  Layers2,
  Mountain,
  Plane,
  TrainFront,
  UserRound,
  UsersRound,
  Utensils,
} from '@/components/ui/icons';

import type { DayOption, FilterOption, TabItem, TimelineEntry } from '@/components/ui';

export const sampleTabs: readonly TabItem<'home' | 'trips' | 'budget' | 'profile'>[] = [
  { key: 'home', label: 'Home', icon: House },
  { key: 'trips', label: 'Trips', icon: BriefcaseBusiness },
  { key: 'budget', label: 'Budget', icon: Layers2 },
  { key: 'profile', label: 'Profile', icon: UserRound },
];

export const sampleShortcuts = [
  { key: 'plan', icon: Plane, title: 'Plan a Trip', helper: 'Create a new trip' },
  { key: 'itinerary', icon: CalendarDays, title: 'Itinerary', helper: 'View & manage' },
  { key: 'expenses', icon: UsersRound, title: 'Expenses', helper: 'Split & settle' },
  { key: 'documents', icon: ContactRound, title: 'Documents', helper: 'Visas, tickets & more' },
] as const;

export const sampleFilters: readonly FilterOption<'all' | 'active' | 'upcoming' | 'completed'>[] = [
  { key: 'all', label: 'All Trips' },
  { key: 'active', label: 'Active (2)' },
  { key: 'upcoming', label: 'Upcoming (1)' },
  { key: 'completed', label: 'Completed (3)' },
];

export const sampleDays: readonly DayOption[] = [
  { key: 'd1', weekday: 'Tue', date: 'Jun 10' },
  { key: 'd2', weekday: 'Wed', date: 'Jun 11' },
  { key: 'd3', weekday: 'Thu', date: 'Jun 12' },
  { key: 'd4', weekday: 'Fri', date: 'Jun 13' },
  { key: 'd5', weekday: 'Sat', date: 'Jun 14' },
];

export const sampleTimeline: readonly TimelineEntry[] = [
  { key: 't1', time: '08:00 AM', title: 'Breakfast at the hotel', icon: Coffee },
  { key: 't2', time: '10:00 AM', title: 'Visit Jungfraujoch', subtitle: 'Top of Europe', icon: Mountain },
  { key: 't3', time: '01:00 PM', title: 'Lunch at Kleine Scheidegg', icon: Utensils },
  { key: 't4', time: '03:30 PM', title: 'Scenic train to Interlaken', icon: TrainFront },
  { key: 't5', time: '07:00 PM', title: 'Back to hotel & relax', icon: BedDouble },
];

/**
 * Status pill examples, matching the reference: Upcoming = ivory (emphasis), Planning = grey (muted).
 * Fixture labels only. No other statuses or status colours are defined before the F7 status model.
 */
export const sampleStatuses = [
  { label: 'Upcoming', tone: 'emphasis' },
  { label: 'Planning', tone: 'muted' },
] as const;

export const sampleRing ={ value: 0.55, label: '55%', caption: 'Spent' } as const;
export const sampleBar = { value: 0.55 } as const;
