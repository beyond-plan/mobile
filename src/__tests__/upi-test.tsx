import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { BalancesData } from '@/data/balances';
import { fetchTripUpiIds, fetchUpiId, saveUpiId, upiPayLink, validateUpiId } from '@/data/upi';
import { balanceLines } from '@/features/balances/balanceLines';
import { BalancesScreen } from '@/features/balances/BalancesScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('UPI ID', () => {
  it('accepts name@handle, allows empty, and refuses anything else', () => {
    for (const ok of ['asha@okbank', 'asha.rao-1@ybl', '9876543210@paytm', '  asha@upi  ', '']) expect(validateUpiId(ok)).toBeNull();
    for (const bad of ['asha', 'asha@', '@bank', 'as ha@bank', 'a@bank', 'asha@bank@x', 'asha@1bank']) expect(validateUpiId(bad)).toMatch(/UPI ID/);
  });

  it('builds a pay link with the amount in rupees and the name encoded', () => {
    const link = upiPayLink('asha@okbank', 'Asha Rao & Co', 123456);
    expect(link).toBe('upi://pay?pa=asha@okbank&pn=Asha%20Rao%20%26%20Co&am=1234.56&cu=INR&tn=Tomo%20trip%20settle-up');
  });

  it('loads, saves and clears the saved one; an unsaved write is a failure', async () => {
    expect(await fetchUpiId(fakeSupabase({ 'profiles.select': [{ data: { upi_id: 'a@b1' } }] }).client, 'u')).toBe('a@b1');
    expect(await fetchUpiId(fakeSupabase({ 'profiles.select': [{ data: { upi_id: null } }] }).client, 'u')).toBe('');
    const { client, calls } = fakeSupabase({ 'profiles.update': [{ data: [{ id: 'u' }] }] });
    await saveUpiId(client, 'u', '  asha@okbank ');
    expect(calls.find((c) => c.op === 'update')?.values).toMatchObject({ upi_id: 'asha@okbank' });
    const cleared = fakeSupabase({ 'profiles.update': [{ data: [{ id: 'u' }] }] });
    await saveUpiId(cleared.client, 'u', '   ');
    expect(cleared.calls.find((c) => c.op === 'update')?.values).toMatchObject({ upi_id: null });
    await expect(saveUpiId(fakeSupabase({ 'profiles.update': [{ data: [] }] }).client, 'u', 'a@bank')).rejects.toThrow('not saved');
  });

  it('reads the trip’s UPI IDs, and treats a failure as none', async () => {
    const ok = fakeSupabase({ 'rpc.get_trip_upi_ids': [{ data: [{ user_id: 'b', upi_id: 'ben@okbank' }] }] });
    expect(await fetchTripUpiIds(ok.client, 't')).toEqual({ b: 'ben@okbank' });
    expect(await fetchTripUpiIds(fakeSupabase({ 'rpc.get_trip_upi_ids': [{ error: new Error('x') }] }).client, 't')).toEqual({});
    expect(await fetchTripUpiIds(fakeSupabase({}).client, 't')).toEqual({});
  });
});

describe('Pay with UPI on balances', () => {
  const data = (over: Partial<BalancesData> = {}): BalancesData => ({
    destination: 'Goa',
    currency: 'INR',
    people: [
      { id: 'a', name: 'Asha (you)', netMinor: -500 },
      { id: 'b', name: 'Ben', netMinor: 500 },
    ],
    payments: [{ fromId: 'a', toId: 'b', amountMinor: 500 }],
    repayments: [],
    hasSplits: true,
    upiIds: { b: 'ben@okbank' },
    ...over,
  });

  it('gives the payer a link; the person being paid and bystanders get none', () => {
    expect(balanceLines(data(), 'a', 'en-IN').payments[0].upiLink).toBe('upi://pay?pa=ben@okbank&pn=Ben&am=5.00&cu=INR&tn=Tomo%20trip%20settle-up');
    expect(balanceLines(data(), 'b', 'en-IN').payments[0]).not.toHaveProperty('upiLink');
    expect(balanceLines(data(), 'b', 'en-IN').payments[0]).not.toHaveProperty('upiHint');
    expect(balanceLines(data(), 'z', 'en-IN').payments[0]).not.toHaveProperty('upiLink');
  });

  it('says so when the person to pay has no UPI ID, and offers nothing outside rupees', () => {
    expect(balanceLines(data({ upiIds: {} }), 'a', 'en-IN').payments[0]).toMatchObject({ upiHint: 'Ben hasn’t added a UPI ID yet.' });
    const usd = balanceLines(data({ currency: 'USD' }), 'a', 'en-US').payments[0];
    expect(usd).not.toHaveProperty('upiLink');
    expect(usd).not.toHaveProperty('upiHint');
  });

  const props = (over = {}) => ({
    destination: 'Goa',
    started: true,
    people: [],
    payments: [{ key: 'a-b', text: 'You pay Ben ₹5', canMark: true, upiLink: 'upi://pay?pa=ben@okbank' }],
    repayments: [],
    working: false,
    errorMessage: null,
    onPayUpi: jest.fn(),
    onMarkPaid: jest.fn(),
    onUndo: jest.fn(),
    onBack: jest.fn(),
    ...over,
  });

  it('opens the link on tap without recording anything', async () => {
    const p = props();
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <BalancesScreen {...p} />
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByTestId('payment-upi-a-b'));
    expect(p.onPayUpi).toHaveBeenCalledWith('upi://pay?pa=ben@okbank');
    expect(p.onMarkPaid).not.toHaveBeenCalled();
  });
});
