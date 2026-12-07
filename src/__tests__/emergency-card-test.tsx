import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import EmergencyCardRoute from '@/app/emergency-card';
import { EMERGENCY_NUMBERS } from '@/content/emergencyNumbers';
import { DESTINATIONS } from '@/data/destinations';
import { countryForDestination, emergencyRows, searchCountries } from '@/data/emergencyCard';
import { EMPTY_EMERGENCY_INFO } from '@/data/emergencyContact';
import { EmergencyCardScreen, type EmergencyCardScreenProps } from '@/features/emergency/EmergencyCardScreen';
import { saveCardDetails } from '@/lib/emergencyCardStore';
import { getSupabaseClient } from '@/lib/supabase/client';
import { fakeSupabase } from '@/test-support/fakeSupabase';

jest.mock('expo-router', () => ({
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn(), push: jest.fn() },
  Redirect: () => null,
  useLocalSearchParams: () => ({}),
  useFocusEffect: (cb: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(cb, [cb]);
  },
}));
jest.mock('@/lib/supabase/client', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('@/lib/supabase/AuthProvider', () => {
  const session = { user: { id: 'me' } };
  return { useAuth: () => ({ session, initializing: false }) };
});

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const INFO = { ...EMPTY_EMERGENCY_INFO, name: 'Ravi', phone: '+91 98765 43210', bloodGroup: 'O+' as const, medicalNotes: 'Peanut allergy' };

describe('emergency numbers', () => {
  it('has numbers for every country in the destination list', () => {
    const missing = [...new Set(DESTINATIONS.map((d) => d.country))].filter((c) => !EMERGENCY_NUMBERS[c]);
    expect(missing).toEqual([]);
  });

  it('holds only dialable numbers, and at least one per country', () => {
    for (const [country, services] of Object.entries(EMERGENCY_NUMBERS)) {
      const all = services.flat();
      expect([country, all.length > 0]).toEqual([country, true]);
      for (const n of all) expect([country, /^[+0-9][0-9 -]{1,14}$/.test(n)]).toEqual([country, true]);
    }
  });

  it('spot-checks well-known numbers', () => {
    expect(EMERGENCY_NUMBERS.India[0]).toEqual(['112']);
    expect(EMERGENCY_NUMBERS['United States'][0]).toEqual(['911']);
    expect(EMERGENCY_NUMBERS.Japan).toEqual([['110'], ['119'], ['119']]);
    expect(EMERGENCY_NUMBERS['United Arab Emirates']).toEqual([['999'], ['998'], ['997']]);
  });

  it('finds the country of a trip, and gives up rather than guess', () => {
    expect(countryForDestination('Goa')).toBe('India');
    expect(countryForDestination('kyoto')).toBe('Japan');
    expect(countryForDestination('Portugal')).toBe('Portugal');
    expect(countryForDestination('Somewhere nice')).toBeNull();
    expect(countryForDestination('')).toBeNull();
    expect(countryForDestination(null)).toBeNull();
  });

  it('joins identical services, lists different ones, and falls back to 112', () => {
    expect(emergencyRows('India')).toEqual([{ service: 'Police, ambulance and fire', numbers: ['112'] }]);
    expect(emergencyRows('Japan').map((r) => r.service)).toEqual(['Police', 'Ambulance', 'Fire']);
    expect(emergencyRows(null)).toEqual([{ service: 'Emergency', numbers: ['112'] }]);
    expect(emergencyRows('Nowhere')).toEqual([{ service: 'Emergency', numbers: ['112'] }]);
    const partial = Object.keys(EMERGENCY_NUMBERS).find((c) => EMERGENCY_NUMBERS[c].some((s) => s.length === 0))!;
    expect(emergencyRows(partial).at(-1)).toEqual({ service: 'Any emergency', numbers: ['112'] });
  });

  it('searches countries by name', () => {
    expect(searchCountries('jap')).toEqual(['Japan']);
    expect(searchCountries('')).toEqual([]);
    expect(searchCountries('united')).toEqual(expect.arrayContaining(['United States', 'United Kingdom', 'United Arab Emirates']));
  });
});

describe('emergency card screen', () => {
  const props = (over: Partial<EmergencyCardScreenProps> = {}): EmergencyCardScreenProps => ({
    name: 'Asha', info: INFO, country: 'Japan', onCountryChange: jest.fn(), errorMessage: null, onCall: jest.fn(), onEdit: jest.fn(), onBack: jest.fn(), ...over,
  });

  it('calls local numbers and the contact', async () => {
    const p = props();
    await wrap(<EmergencyCardScreen {...p} />);
    await fireEvent.press(screen.getByTestId('emergency-card-call-Ambulance-119'));
    expect(p.onCall).toHaveBeenCalledWith('119');
    await fireEvent.press(screen.getByTestId('emergency-card-call-contact'));
    expect(p.onCall).toHaveBeenCalledWith('+91 98765 43210');
  });

  it('keeps medical details hidden until tapped', async () => {
    await wrap(<EmergencyCardScreen {...props()} />);
    expect(screen.queryByTestId('emergency-card-blood')).toBeNull();
    expect(screen.queryByText('Peanut allergy')).toBeNull();
    await fireEvent.press(screen.getByTestId('emergency-card-medical-show'));
    expect(screen.getByTestId('emergency-card-blood')).toBeTruthy();
    expect(screen.getByText('Peanut allergy')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('emergency-card-medical-hide'));
    expect(screen.queryByText('Peanut allergy')).toBeNull();
  });

  it('lets you pick the country you are in', async () => {
    const p = props({ country: null });
    await wrap(<EmergencyCardScreen {...p} />);
    expect(screen.getByTestId('emergency-card-call-Emergency-112')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('emergency-card-change-country'));
    await fireEvent.changeText(screen.getByTestId('emergency-card-country-search'), 'thai');
    await fireEvent.press(screen.getByTestId('emergency-card-country-option-Thailand'));
    expect(p.onCountryChange).toHaveBeenCalledWith('Thailand');
  });

  it('says so when nothing is saved, and offers to add it', async () => {
    const p = props({ info: EMPTY_EMERGENCY_INFO });
    await wrap(<EmergencyCardScreen {...p} />);
    expect(screen.getByText('No emergency contact saved yet.')).toBeTruthy();
    expect(screen.queryByTestId('emergency-card-medical')).toBeNull();
    await fireEvent.press(screen.getByTestId('emergency-card-edit'));
    expect(p.onEdit).toHaveBeenCalled();
  });
});

describe('emergency card with no connection', () => {
  const offline = { message: 'Network request failed' };
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(getSupabaseClient).mockReturnValue(fakeSupabase({ 'profiles.select': [{ error: offline }, { error: offline }] }).client);
  });

  it('shows the details saved on the phone', async () => {
    await saveCardDetails('me', { name: 'Asha', info: INFO });
    await wrap(<EmergencyCardRoute />);
    await waitFor(() => expect(screen.getByTestId('emergency-card-call-contact')).toBeTruthy());
    expect(screen.queryByTestId('emergency-card-error')).toBeNull();
  });

  it('still shows emergency numbers with nothing saved', async () => {
    await wrap(<EmergencyCardRoute />);
    await waitFor(() => expect(screen.getByTestId('emergency-card-error')).toBeTruthy());
    expect(screen.getByTestId('emergency-card-call-Emergency-112')).toBeTruthy();
  });
});
