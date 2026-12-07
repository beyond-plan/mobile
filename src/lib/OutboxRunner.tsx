import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { executeOutboxOp } from '@/data/outboxExecute';
import { flushOutbox, refreshOutboxStatus } from '@/lib/outbox';
import { resetOutboxStatus, usePendingChanges } from '@/lib/outboxStatus';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const RETRY_EVERY_MS = 20_000;

/**
 * Sends changes made offline (src/lib/outbox.ts): when the app opens or comes back to the front, shortly after
 * something is queued, and every 20 seconds while anything is still waiting. Renders nothing.
 */
export function OutboxRunner() {
  const userId = useAuth().session?.user.id ?? null;
  const waiting = usePendingChanges().length;
  const sending = useRef(false);

  const send = useCallback(async () => {
    if (!userId || sending.current) return;
    sending.current = true;
    try {
      await flushOutbox(userId, (op) => executeOutboxOp(getSupabaseClient(), userId, op));
    } finally {
      sending.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      resetOutboxStatus();
      return;
    }
    void refreshOutboxStatus(userId).then(send);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void send();
    });
    return () => sub.remove();
  }, [userId, send]);

  useEffect(() => {
    if (waiting === 0) return;
    void send();
    const timer = setInterval(() => void send(), RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [waiting, send]);

  return null;
}
