import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CreateTripScreen } from '@/features/trips/CreateTripScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

function baseProps(overrides: Partial<Parameters<typeof CreateTripScreen>[0]> = {}) {
  return {
    destinationQuery: '',
    onDestinationQueryChange: jest.fn(),
    destinationConfirmed: false,
    onSelectDestination: jest.fn(),
    onChangeDestination: jest.fn(),
    startDate: '',
    onStartDateChange: jest.fn(),
    endDate: '',
    onEndDateChange: jest.fn(),
    budgetAmount: '',
    onBudgetAmountChange: jest.fn(),
    currency: 'INR',
    onCurrencyChange: jest.fn(),
    fieldErrors: null,
    errorMessage: null,
    submitting: false,
    onSubmit: jest.fn(),
    onBack: jest.fn(),
    ...overrides,
  };
}

describe('CreateTripScreen', () => {
  it('renders the destination search field, date fields, budget field and the default currency', async () => {
    await renderScreen(<CreateTripScreen {...baseProps()} />);
    expect(screen.getByTestId('create-trip-destination-search')).toBeTruthy();
    expect(screen.getByTestId('create-trip-start-date')).toBeTruthy();
    expect(screen.getByTestId('create-trip-end-date')).toBeTruthy();
    expect(screen.getByTestId('create-trip-budget')).toBeTruthy();
    expect(screen.getByTestId('create-trip-currency-toggle')).toBeTruthy();
    expect(screen.getByText('INR ₹')).toBeTruthy();
    expect(screen.getByTestId('create-trip-submit')).toBeTruthy();
  });

  it('shows matching destination results as the query changes and selects one', async () => {
    const onSelectDestination = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ destinationQuery: 'switz', onSelectDestination })} />);
    expect(screen.getByTestId('create-trip-destination-option-switzerland')).toBeTruthy();
    expect(screen.queryByTestId('create-trip-destination-option-dubai')).toBeNull();
    await fireEvent.press(screen.getByTestId('create-trip-destination-option-switzerland'));
    expect(onSelectDestination).toHaveBeenCalledWith('Switzerland');
  });

  it('offers to use anything typed, but not twice for a suggestion', async () => {
    const onSelectDestination = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ destinationQuery: ' Tiny Hamlet ', onSelectDestination })} />);
    await fireEvent.press(screen.getByTestId('create-trip-destination-use-typed'));
    expect(onSelectDestination).toHaveBeenCalledWith('Tiny Hamlet');
  });

  it('does not repeat a fully typed suggestion', async () => {
    await renderScreen(<CreateTripScreen {...baseProps({ destinationQuery: 'dubai' })} />);
    expect(screen.getByTestId('create-trip-destination-option-dubai')).toBeTruthy();
    expect(screen.queryByTestId('create-trip-destination-use-typed')).toBeNull();
  });

  it('searches the currencies', async () => {
    const onCurrencyChange = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ onCurrencyChange })} />);
    await fireEvent.press(screen.getByTestId('create-trip-currency-toggle'));
    expect(screen.queryByTestId('create-trip-currency-option-LKR')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('create-trip-currency-search'), 'sri');
    await fireEvent.press(screen.getByTestId('create-trip-currency-option-LKR'));
    expect(onCurrencyChange).toHaveBeenCalledWith('LKR');
  });

  it('shows the confirmed destination as a locked field, with a way to change it', async () => {
    const onChangeDestination = jest.fn();
    await renderScreen(
      <CreateTripScreen {...baseProps({ destinationQuery: 'Dubai', destinationConfirmed: true, onChangeDestination })} />,
    );
    expect(screen.getByTestId('create-trip-destination-search').props.editable).toBe(false);
    expect(screen.queryByTestId('create-trip-destination-option-dubai')).toBeNull();
    await fireEvent.press(screen.getByTestId('create-trip-destination-change'));
    expect(onChangeDestination).toHaveBeenCalledTimes(1);
  });

  it('opens the currency list and calls onCurrencyChange when an option is picked', async () => {
    const onCurrencyChange = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ onCurrencyChange })} />);
    expect(screen.queryByTestId('create-trip-currency-option-USD')).toBeNull();
    await fireEvent.press(screen.getByTestId('create-trip-currency-toggle'));
    expect(screen.getByTestId('create-trip-currency-option-USD')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('create-trip-currency-option-USD'));
    expect(onCurrencyChange).toHaveBeenCalledWith('USD');
  });

  it('calls onSubmit and onBack', async () => {
    const onSubmit = jest.fn();
    const onBack = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ onSubmit, onBack })} />);
    await fireEvent.press(screen.getByTestId('create-trip-submit'));
    await fireEvent.press(screen.getByTestId('create-trip-back'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows field-level errors next to the relevant field', async () => {
    await renderScreen(
      <CreateTripScreen
        {...baseProps({ fieldErrors: { destination: 'Select a destination.', budgetAmount: 'Enter a valid amount.' } })}
      />,
    );
    expect(screen.getByTestId('create-trip-destination-search-error')).toBeTruthy();
    expect(screen.getByText('Select a destination.')).toBeTruthy();
    expect(screen.getByTestId('create-trip-budget-error')).toBeTruthy();
  });

  it('shows a general error message when present', async () => {
    await renderScreen(<CreateTripScreen {...baseProps({ errorMessage: "Couldn't create your trip. Please try again." })} />);
    expect(screen.getByTestId('create-trip-error')).toBeTruthy();
  });

  it('disables back and the currency toggle, and does not submit again while submitting (duplicate-submit prevention)', async () => {
    const onSubmit = jest.fn();
    const onBack = jest.fn();
    await renderScreen(<CreateTripScreen {...baseProps({ submitting: true, onSubmit, onBack })} />);
    await fireEvent.press(screen.getByTestId('create-trip-submit'));
    await fireEvent.press(screen.getByTestId('create-trip-back'));
    await fireEvent.press(screen.getByTestId('create-trip-currency-toggle'));
    // Button disables itself while `loading` (see components/ui/Button.tsx); back and the currency
    // toggle are wired to `undefined` while submitting, so none of these presses should land, and the
    // currency list should never open.
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.queryByTestId('create-trip-currency-option-USD')).toBeNull();
  });
});
