/** Your own name and emergency info, kept on the phone so the emergency card works with no connection. */
import type { EmergencyInfo } from '@/data/emergencyContact';
import { cacheKey, loadCache, saveCache } from '@/lib/offlineCache';

import type { HealthDocumentSummary } from '@/data/personalDocuments';

/** `health` is absent in copies saved before health documents existed. */
export type CardDetails = { name: string; info: EmergencyInfo; health?: HealthDocumentSummary[] };

const key = (userId: string) => cacheKey(userId, 'emergency-card');

export const saveCardDetails = (userId: string, details: CardDetails) => saveCache(key(userId), details);

export async function loadCardDetails(userId: string): Promise<CardDetails | null> {
  return (await loadCache<CardDetails>(key(userId)))?.data ?? null;
}
