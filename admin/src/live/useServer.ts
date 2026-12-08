import { useCallback, useEffect, useState } from 'react';

export function useServer<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    setError('');
    load().then(setData, (e: Error) => setError(e.message));
  }, [load]);
  useEffect(reload, [reload]);
  return { data, error, reload };
}

/** One change at a time, with the server's message when it refuses. */
export function useSave(toast: (s: string) => void, reload: () => void) {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(task: () => Promise<unknown>, done: string) {
    if (busy) return false;
    setBusy(true);
    setProblem('');
    try {
      await task();
      toast(done);
      reload();
      return true;
    } catch (e) {
      setProblem((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { save, busy, problem };
}
