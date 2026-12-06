import { buildReadinessView } from '@/data/readiness';
import type { Traveller } from '@/data/travellers';

export const SAMPLE_TRAVELLERS: Traveller[] = [
  { id: 'u1', name: 'Asha', photoUrl: null, isOwner: true, isMe: true, joinedLabel: 'Jun 1, 2026' },
  { id: 'u2', name: 'Ravi', photoUrl: null, isOwner: false, isMe: false, joinedLabel: 'Jun 2, 2026' },
];

/** A Paris readiness view where Asha has ticked her passport and Ravi has ticked his passport and tickets. */
export function sampleReadiness(destination = 'Paris') {
  return buildReadinessView(destination, SAMPLE_TRAVELLERS, [
    { userId: 'u1', itemKey: 'passport-valid' },
    { userId: 'u2', itemKey: 'passport-valid' },
    { userId: 'u2', itemKey: 'tickets' },
  ]);
}
