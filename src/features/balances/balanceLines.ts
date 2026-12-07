import type { BalancesData } from '@/data/balances';
import { formatDateWithYear } from '@/lib/dateFormat';
import { upiPayLink } from '@/data/upi';
import { formatMoney } from '@/lib/money';
import { localIsoDate } from '@/lib/tripStatus';

import type { BalancesScreenProps } from './BalancesScreen';

export const paymentKey = (p: { fromId: string; toId: string }) => `${p.fromId}-${p.toId}`;

/** Pure: turns balances into the sentences the screen shows, written from the signed-in user's side. */
export function balanceLines(
  data: BalancesData,
  userId: string,
  locale: string,
): Pick<BalancesScreenProps, 'destination' | 'started' | 'people' | 'payments' | 'repayments'> {
  const money = (minor: number) => formatMoney(minor, data.currency, locale);
  const names = new Map(data.people.map((p) => [p.id, p.name.replace(/ \(you\)$/, '')]));
  const name = (id: string) => names.get(id) ?? 'Someone who left';
  const involved = (p: { fromId: string; toId: string }) => p.fromId === userId || p.toId === userId;
  const sentence = (p: { fromId: string; toId: string; amountMinor: number }, past: boolean) => {
    const from = p.fromId === userId ? 'You' : name(p.fromId);
    const to = p.toId === userId ? 'you' : name(p.toId);
    const verb = past ? 'paid' : p.fromId === userId ? 'pay' : 'pays';
    return `${from} ${verb} ${to} ${money(p.amountMinor)}`;
  };

  return {
    destination: data.destination,
    started: data.hasSplits || data.repayments.length > 0,
    people: data.people.map((p) => {
      const you = p.id === userId;
      const summary =
        p.netMinor > 0
          ? `${you ? 'You get' : 'Gets'} back ${money(p.netMinor)}`
          : p.netMinor < 0
            ? `${you ? 'You owe' : 'Owes'} ${money(-p.netMinor)}`
            : 'Settled up';
      const tone = p.netMinor > 0 ? ('positive' as const) : p.netMinor < 0 ? ('negative' as const) : undefined;
      return { id: p.id, name: p.name, summary, ...(tone ? { tone } : {}) };
    }),
    payments: data.payments.map((p) => {
      // UPI is rupees only, and only the person who pays sees the button.
      const upiId = p.fromId === userId && data.currency === 'INR' ? data.upiIds[p.toId] : undefined;
      const noUpi = p.fromId === userId && data.currency === 'INR' && !upiId;
      return {
        key: paymentKey(p),
        text: sentence(p, false),
        canMark: involved(p),
        ...(upiId ? { upiLink: upiPayLink(upiId, name(p.toId), p.amountMinor) } : {}),
        ...(noUpi ? { upiHint: `${name(p.toId)} hasn’t added a UPI ID yet.` } : {}),
      };
    }),
    repayments: data.repayments.map((r) => ({
      id: r.id,
      text: sentence(r, true),
      dateLabel: formatDateWithYear(localIsoDate(new Date(r.createdAt)), locale),
      canUndo: involved(r),
    })),
  };
}
