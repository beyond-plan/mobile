import { useLocalSearchParams } from 'expo-router';

import { ExpenseFormContainer } from '@/features/budget/ExpenseFormContainer';

export default function NewExpenseRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <ExpenseFormContainer key={tripId} tripId={tripId} expenseId={null} />;
}
