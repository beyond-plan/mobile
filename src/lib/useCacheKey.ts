import { cacheKey } from '@/lib/offlineCache';
import { useAuth } from '@/lib/supabase/AuthProvider';

/** The saved-copy key for a screen of the signed-in person (null while signed out, which turns saving off). */
export function useCacheKey(name: string | null): string | null {
  const userId = useAuth().session?.user.id;
  return userId && name ? cacheKey(userId, name) : null;
}
