/** Sends one queued change (src/lib/outbox.ts) using the same data functions the screens use online. */
import type { SupabaseClient } from '@supabase/supabase-js';

import { setChecklistItemDone } from '@/data/checklist';
import { addExpense } from '@/data/expenses';
import { setReady } from '@/data/readiness';
import type { OutboxOp } from '@/lib/outbox';
import type { Database } from '@/types/database';

export async function executeOutboxOp(supabase: SupabaseClient<Database>, userId: string, op: OutboxOp): Promise<void> {
  switch (op.type) {
    case 'checklist.done':
      return setChecklistItemDone(supabase, op.itemId, op.done);
    case 'ready.set':
      return setReady(supabase, op.tripId, userId, op.itemKey, op.ready);
    case 'expense.add':
      try {
        await addExpense(supabase, op.tripId, op.currency, op.input, op.expenseId);
      } catch (error) {
        // Already saved (an earlier send got through but the reply was lost): nothing more to do.
        if ((error as { code?: string })?.code === '23505') return;
        throw error;
      }
  }
}
