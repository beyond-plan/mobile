import { currencyExponent, formatMoney, percentFloor } from '@/lib/money';

describe('money', () => {
  it('uses ISO 4217 minor-unit exponents', () => {
    expect(currencyExponent('INR')).toBe(2);
    expect(currencyExponent('JPY')).toBe(0);
    expect(currencyExponent('KWD')).toBe(3);
  });

  it('formats INR with Indian digit grouping and no decimals for whole amounts', () => {
    expect(formatMoney(13_250_000, 'INR', 'en-IN')).toBe('₹1,32,500');
    expect(formatMoney(44_000_000, 'INR', 'en-IN')).toBe('₹4,40,000');
    expect(formatMoney(450_000, 'INR', 'en-IN')).toBe('₹4,500');
  });

  it('shows fractional amounts at the currency exponent', () => {
    expect(formatMoney(12_345, 'INR', 'en-IN')).toBe('₹123.45');
    expect(formatMoney(1_234, 'KWD', 'en')).toContain('1.234');
  });

  it('rounds percentages down and handles a zero total', () => {
    expect(percentFloor(13_250_000, 24_000_000)).toBe(55);
    expect(percentFloor(7_500, 12_000)).toBe(62);
    expect(percentFloor(1, 0)).toBe(0);
  });
});
