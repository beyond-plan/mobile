import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { addExpense, fetchExpenseFormData, updateExpense, validateExpenseInput } from '@/data/expenses';
import { convertToTripMinor, foreignSummary, parseRate } from '@/data/foreignExpense';
import { ExpenseFormScreen } from '@/features/budget/ExpenseFormScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('exchange rate and conversion', () => {
  it('accepts a plain positive rate with up to six decimals', () => {
    expect(parseRate('83.5')).toBe(83.5);
    expect(parseRate(' 0.012345 ')).toBe(0.012345);
    for (const bad of ['', '0', '0.0', '-1', '1e3', '1,5', 'abc', '0.1234567', '.5']) expect(parseRate(bad)).toBeNull();
  });

  it('converts into the trip currency’s minor units, rounding to the nearest unit', () => {
    expect(convertToTripMinor('50', { currency: 'USD', rate: '83.5' }, 'INR')).toBe(417500); // ₹4,175.00
    expect(convertToTripMinor('10.50', { currency: 'EUR', rate: '90.123' }, 'INR')).toBe(94629); // 946.2915 → 946.29
    expect(convertToTripMinor('5000', { currency: 'JPY', rate: '0.55' }, 'INR')).toBe(275000); // yen has no minor unit
    expect(convertToTripMinor('100', { currency: 'INR', rate: '1.8' }, 'JPY')).toBe(180); // into a no-decimals trip
  });

  it('gives nothing for unusable input or a result that rounds to zero', () => {
    expect(convertToTripMinor('', { currency: 'USD', rate: '83' }, 'INR')).toBeNull();
    expect(convertToTripMinor('50', { currency: 'USD', rate: '' }, 'INR')).toBeNull();
    expect(convertToTripMinor('0', { currency: 'USD', rate: '83' }, 'INR')).toBeNull();
    expect(convertToTripMinor('1', { currency: 'JPY', rate: '0.001' }, 'JPY')).toBeNull();
  });

  it('describes a foreign expense for lists', () => {
    expect(foreignSummary({ originalAmountMinor: 5000, originalCurrency: 'USD', exchangeRate: 83.5 }, 'INR', 'en-US')).toBe('$50 · 1 USD = 83.5 INR');
  });
});

describe('validating a foreign expense', () => {
  const base = { amount: '50', description: 'Dinner', spentOn: '2026-06-10' };
  it('is fine with a currency and rate', () => {
    expect(validateExpenseInput({ ...base, foreign: { currency: 'USD', rate: '83.5' } }, 'INR')).toBeNull();
  });
  it('asks for the rate, and refuses a bad one', () => {
    expect(validateExpenseInput({ ...base, foreign: { currency: 'USD', rate: '' } }, 'INR')?.rate).toMatch(/exchange rate/);
    expect(validateExpenseInput({ ...base, foreign: { currency: 'USD', rate: 'x' } }, 'INR')?.rate).toMatch(/above 0/);
  });
  it('refuses the trip’s own currency as the other currency', () => {
    expect(validateExpenseInput({ ...base, foreign: { currency: 'INR', rate: '1' } }, 'INR')?.currency).toMatch(/other than INR/);
  });
  it('reads the amount in the foreign currency’s units (yen have no decimals is still just a number)', () => {
    expect(validateExpenseInput({ ...base, amount: '12.5', foreign: { currency: 'USD', rate: '83' } }, 'INR')).toBeNull();
  });
  it('leaves normal expenses alone', () => {
    expect(validateExpenseInput(base, 'INR')).toBeNull();
    expect(validateExpenseInput({ ...base, foreign: null }, 'INR')).toBeNull();
  });
});

describe('saving a foreign expense', () => {
  it('stores the converted amount and what was actually paid, locked', async () => {
    const { client, calls } = fakeSupabase({ 'expenses.insert': [{ data: { id: 'e1' } }] });
    await addExpense(client, 't', 'INR', { amount: '50', description: 'Dinner', spentOn: '2026-06-10', foreign: { currency: 'USD', rate: '83.5' } });
    expect(calls.find((c) => c.op === 'insert')?.values).toMatchObject({
      amount_minor: 417500,
      original_amount_minor: 5000,
      original_currency: 'USD',
      exchange_rate: 83.5,
    });
  });

  it('clears the original when switched back to the trip currency, and leaves it alone when the form says nothing', async () => {
    const back = fakeSupabase({ 'expenses.update': [{ data: [{ id: 'e1' }] }] });
    await updateExpense(back.client, 'e1', 'INR', { amount: '900', description: 'Dinner', spentOn: '2026-06-10', foreign: null });
    expect(back.calls.find((c) => c.op === 'update')?.values).toMatchObject({ amount_minor: 90000, original_amount_minor: null, original_currency: null, exchange_rate: null });
    const quiet = fakeSupabase({ 'expenses.update': [{ data: [{ id: 'e1' }] }] });
    await updateExpense(quiet.client, 'e1', 'INR', { amount: '900', description: 'Dinner', spentOn: '2026-06-10' });
    expect(quiet.calls.find((c) => c.op === 'update')?.values).not.toHaveProperty('original_currency');
  });

  it('reopens an expense showing what was paid, not the converted amount', async () => {
    const row = {
      id: 'e1', trip_id: 't', amount_minor: 417500, description: 'Dinner', spent_on: '2026-06-10', created_by: 'u', category: null,
      paid_by: null, split_between: null, original_amount_minor: 5000, original_currency: 'USD', exchange_rate: 83.5,
    };
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 't', owner_id: 'u', destination: 'Goa', currency: 'INR' } }],
      'rpc.list_trip_travellers': [{ data: [] }],
      'expenses.select': [{ data: row }],
    });
    const source = await fetchExpenseFormData(client, 't', 'e1', 'u');
    expect(source.existing?.input).toMatchObject({ amount: '50', foreign: { currency: 'USD', rate: '83.5' } });
  });
});

describe('expense form: paid in another currency', () => {
  const props = (over = {}) => ({
    mode: 'add' as const,
    destination: 'Goa',
    currency: 'INR',
    amount: '50',
    onAmountChange: jest.fn(),
    description: '',
    onDescriptionChange: jest.fn(),
    spentOn: '2026-06-10',
    onSpentOnChange: jest.fn(),
    fieldErrors: null,
    errorMessage: null,
    submitting: false,
    onSubmit: jest.fn(),
    onBack: jest.fn(),
    ...over,
  });
  const wrap = (p: ReturnType<typeof props>) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <ExpenseFormScreen {...p} />
    </SafeAreaProvider>
  );

  it('is off by default, and the toggle asks for it', async () => {
    const onToggle = jest.fn();
    await render(wrap(props({ foreign: { value: null, onToggle, onCurrencyChange: jest.fn(), onRateChange: jest.fn(), convertedLabel: null } })));
    expect(screen.getByText('Amount (INR)')).toBeTruthy();
    expect(screen.queryByTestId('expense-foreign-rate')).toBeNull();
    await fireEvent.press(screen.getByTestId('expense-foreign-toggle'));
    expect(onToggle).toHaveBeenCalled();
  });

  it('shows the currency, the rate and what it comes to, and relabels the amount', async () => {
    const onRateChange = jest.fn();
    const onCurrencyChange = jest.fn();
    await render(
      wrap(props({ foreign: { value: { currency: 'USD', rate: '83.5' }, onToggle: jest.fn(), onCurrencyChange, onRateChange, convertedLabel: '₹4,175' } })),
    );
    expect(screen.getByText('Amount (USD)')).toBeTruthy();
    expect(screen.getByText('Exchange rate: 1 USD = ? INR')).toBeTruthy();
    expect(screen.getByTestId('expense-foreign-converted').props.children).toBe('Adds ₹4,175 to this trip.');
    await fireEvent.changeText(screen.getByTestId('expense-foreign-rate'), '84');
    expect(onRateChange).toHaveBeenCalledWith('84');
    await fireEvent.press(screen.getByTestId('expense-foreign-currency-toggle'));
    expect(screen.queryByTestId('expense-foreign-option-INR')).toBeNull(); // the trip's own currency isn't offered
    await fireEvent.press(screen.getByTestId('expense-foreign-option-EUR'));
    expect(onCurrencyChange).toHaveBeenCalledWith('EUR');
  });
});
