import { useLocalSearchParams } from 'expo-router';

import { ExpenseFormContainer } from '@/features/budget/ExpenseFormContainer';

export default function EditExpenseRoute() {
  const { tripId, expenseId } = useLocalSearchParams<{ tripId: string; expenseId: string }>();
  return <ExpenseFormContainer key={expenseId} tripId={tripId} expenseId={expenseId} />;
}
