/**
 * SAMPLE DATA — DISPLAY-ONLY BUDGET SCREEN, UNTIL F7.
 * Copied from the approved Budget reference screenshot for visual review only. Filter labels and
 * counts are the reference's sample labels, and "All Trips" is shown selected as in the reference.
 * The filter is presentational: the sample trips carry no status (none is invented), so no status
 * filtering exists until the F7 status model.
 */
import type { BudgetScreenProps } from '@/features/budget/BudgetScreen';

export const budgetFixture: BudgetScreenProps = {
  locale: 'en-IN',
  currency: 'INR',
  selectedFilter: 'all',
  // Total ₹4,40,000; Spent ₹2,25,000; Committed ₹45,000; Remaining ₹1,70,000 (INR minor units).
  totals: {
    allocatedMinor: 44_000_000,
    actualMinor: 22_500_000,
    committedMinor: 4_500_000,
    availableMinor: 17_000_000,
  },
  filters: [
    { key: 'all', label: 'All Trips' },
    { key: 'active', label: 'Active (2)' },
    { key: 'upcoming', label: 'Upcoming (1)' },
    { key: 'completed', label: 'Completed (3)' },
  ],
  trips: [
    { id: 'sample-switzerland', destination: 'Switzerland', dateRange: 'Jun 10 – Jun 20', actualMinor: 13_250_000, allocatedMinor: 24_000_000 },
    { id: 'sample-vietnam', destination: 'Vietnam', dateRange: 'Aug 05 – Aug 12', actualMinor: 6_500_000, allocatedMinor: 12_000_000 },
    { id: 'sample-dubai', destination: 'Dubai', dateRange: 'Oct 10 – Oct 14', actualMinor: 2_000_000, allocatedMinor: 8_000_000 },
  ],
  insight: { title: 'Budget Insight', body: 'You’re on track to finish within budget.' },
};
