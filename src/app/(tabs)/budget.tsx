import { budgetFixture } from '@/__fixtures__/budget';
import { BudgetScreen } from '@/features/budget/BudgetScreen';

// Display-only Budget with SAMPLE fixture data until F7. The status filter is presentational
// (no selection changes, no list filtering) until F7 defines trip statuses.
export default function BudgetRoute() {
  return <BudgetScreen {...budgetFixture} />;
}
