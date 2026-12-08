import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';

import { sendProblemReport, validateReport } from '@/data/support';
import { ReportProblemScreen } from '@/features/legal/ReportProblemScreen';
import { appVersion, platformLabel } from '@/lib/appInfo';
import { getLastError } from '@/lib/errorLog';
import { isConnectionError } from '@/lib/offlineCache';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function ReportProblemRoute() {
  const { session, initializing } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  async function onSend() {
    if (busy.current) return;
    const invalid = validateReport(message);
    setError(invalid ?? undefined);
    if (invalid) return;
    busy.current = true;
    setSending(true);
    setErrorMessage(null);
    try {
      await sendProblemReport(getSupabaseClient(), { message, screen: null, lastError: getLastError(), appVersion: appVersion(), platform: platformLabel() });
      setSent(true);
    } catch (e) {
      console.warn('Failed to send a problem report:', e);
      setErrorMessage(
        isConnectionError(e)
          ? 'No connection. Your message is still here; send it when you’re back online.'
          : (e as { code?: string }).code === 'TM002'
            ? 'You’ve sent a lot of reports today. Please try again tomorrow.'
            : "Couldn't send. Please try again.",
      );
    } finally {
      setSending(false);
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <ReportProblemScreen message={message} onChange={setMessage} error={error} sending={sending} sent={sent} errorMessage={errorMessage} onSend={onSend} onBack={back} />
  );
}
