/** Your own name and emergency info, kept on the phone so the emergency card works with no connection. */
import type { EmergencyInfo } from '@/data/emergencyContact';
import { cacheKey, loadCache, saveCache } from '@/lib/offlineCache';

export type CardDetails = { name: string; info: EmergencyInfo };

const key = (userId: string) => cacheKey(userId, 'emergency-card');

export const saveCardDetails = (userId: string, details: CardDetails) => saveCache(key(userId), details);

export async function loadCardDetails(userId: string): Promise<CardDetails | null> {
  return (await loadCache<CardDetails>(key(userId)))?.data ?? null;
}
