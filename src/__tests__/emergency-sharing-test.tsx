import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { fetchSharedEmergencyInfo, hasContact, hasMedical, telLink, validateEmergencyInfo, EMPTY_EMERGENCY_INFO } from '@/data/emergencyContact';
import { fetchTravellers, type Traveller } from '@/data/travellers';
import { EmergencyContactScreen, type EmergencyContactScreenProps } from '@/features/profile/EmergencyContactScreen';
import { TravellersScreen } from '@/features/travellers/TravellersScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const wrap = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('emergency info rules', () => {
  it('limits medical notes to 500 characters', () => {
    expect(validateEmergencyInfo({ ...EMPTY_EMERGENCY_INFO, medicalNotes: 'x'.repeat(500) })).toBeNull();
    expect(validateEmergencyInfo({ ...EMPTY_EMERGENCY_INFO, medicalNotes: 'x'.repeat(501) })?.medicalNotes).toMatch(/500/);
    expect(validateEmergencyInfo({ ...EMPTY_EMERGENCY_INFO, name: 'Asha' })?.phone).toMatch(/phone/);
  });

  it('knows what there is to share', () => {
    expect(hasContact({ name: 'Asha', phone: '123' })).toBe(true);
    expect(hasContact({ name: 'Asha', phone: ' ' })).toBe(false);
    expect(hasMedical({ bloodGroup: null, medicalNotes: ' ' })).toBe(false);
    expect(hasMedical({ bloodGroup: 'O+', medicalNotes: '' })).toBe(true);
  });

  it('makes a dialler link without spaces or brackets, keeping a leading +', () => {
    expect(telLink('+91 (98765) 43-210')).toBe('tel:+919876543210');
    expect(telLink(' 112 ')).toBe('tel:112');
  });
});

describe('what others shared', () => {
  const row = (over = {}) => ({ user_id: 'b', contact_name: 'Ravi', contact_phone: '+91 98765 43210', blood_group: 'O+', medical_notes: 'Peanut allergy', ...over });

  it('reads each person’s shared parts, treating anything not shared (null) as missing', async () => {
    const { client } = fakeSupabase({
      'rpc.get_trip_emergency_info': [{ data: [row(), row({ user_id: 'c', contact_name: null, contact_phone: null, blood_group: 'Z', medical_notes: '  ' })] }],
    });
    expect(await fetchSharedEmergencyInfo(client, 't')).toEqual({
      b: { contact: { name: 'Ravi', phone: '+91 98765 43210' }, bloodGroup: 'O+', medicalNotes: 'Peanut allergy' },
      c: { contact: null, bloodGroup: null, medicalNotes: null },
    });
  });

  it('shows nothing, rather than failing, when it can’t be read', async () => {
    expect(await fetchSharedEmergencyInfo(fakeSupabase({ 'rpc.get_trip_emergency_info': [{ error: { message: 'x' } }] }).client, 't')).toEqual({});
    expect(await fetchSharedEmergencyInfo(fakeSupabase({}).client, 't')).toEqual({});
  });

  it('puts it on the traveller, never on yourself', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { destination: 'Goa' } }],
      'rpc.list_trip_travellers': [
        { data: [
          { user_id: 'me', display_name: 'Asha', is_owner: true, joined_at: '2026-06-01T00:00:00Z', avatar_path: null },
          { user_id: 'b', display_name: 'Ben', is_owner: false, joined_at: '2026-06-02T00:00:00Z', avatar_path: null },
        ] },
      ],
      'rpc.get_trip_emergency_info': [{ data: [row(), row({ user_id: 'me' })] }],
    });
    const data = await fetchTravellers(client, 't', 'me', 'en-IN');
    expect(data.travellers.find((t) => t.id === 'b')?.emergency?.contact?.name).toBe('Ravi');
    expect(data.travellers.find((t) => t.id === 'me')?.emergency).toBeUndefined();
  });
});

describe('Travellers screen', () => {
  const t = (over: Partial<Traveller> = {}): Traveller => ({ id: 'b', name: 'Ben', photoUrl: null, isOwner: false, isMe: false, joinedLabel: 'Jun 2, 2026', ...over });
  const props = (travellers: Traveller[], over = {}) => ({
    destination: 'Goa',
    travellers,
    working: false,
    errorMessage: null,
    onInvite: jest.fn(),
    onCall: jest.fn(),
    onRemove: jest.fn(),
    onLeave: jest.fn(),
    onBack: jest.fn(),
    ...over,
  });
  const me = t({ id: 'me', name: 'Asha', isMe: true, isOwner: true });

  it('shows what a traveller shared, and calls their contact', async () => {
    const p = props([me, t({ emergency: { contact: { name: 'Ravi', phone: '+91 98765 43210' }, bloodGroup: 'O+', medicalNotes: 'Peanut allergy' } })]);
    await wrap(<TravellersScreen {...p} />);
    expect(screen.getByTestId('traveller-emergency-contact-b').props.children.join('')).toBe('Contact: Ravi, +91 98765 43210');
    expect(screen.getByTestId('traveller-blood-b').props.children.join('')).toBe('Blood group: O+');
    expect(screen.getByTestId('traveller-medical-b').props.children.join('')).toBe('Medical notes: Peanut allergy');
    await fireEvent.press(screen.getByTestId('traveller-call-b'));
    expect(p.onCall).toHaveBeenCalledWith('+91 98765 43210');
    expect(screen.queryByTestId('travellers-emergency-hint')).toBeNull();
  });

  it('shows only the parts that were shared', async () => {
    await wrap(<TravellersScreen {...props([me, t({ emergency: { contact: null, bloodGroup: 'A-', medicalNotes: null } })])} />);
    expect(screen.queryByTestId('traveller-call-b')).toBeNull();
    expect(screen.queryByTestId('traveller-medical-b')).toBeNull();
    expect(screen.getByTestId('traveller-blood-b')).toBeTruthy();
  });

  it('points to Profile when nobody has shared, but not when you are alone on the trip', async () => {
    const view = await wrap(<TravellersScreen {...props([me, t()])} />);
    expect(screen.getByTestId('travellers-emergency-hint')).toBeTruthy();
    await view.unmount();
    await wrap(<TravellersScreen {...props([me])} />);
    expect(screen.queryByTestId('travellers-emergency-hint')).toBeNull();
  });
});

describe('Emergency info form', () => {
  const props = (over: Partial<EmergencyContactScreenProps> = {}): EmergencyContactScreenProps => ({
    name: '', phone: '', onNameChange: jest.fn(), onPhoneChange: jest.fn(),
    bloodGroup: null, onBloodGroupChange: jest.fn(), medicalNotes: '', onMedicalNotesChange: jest.fn(),
    shareContact: false, onShareContactChange: jest.fn(), shareMedical: false, onShareMedicalChange: jest.fn(),
    errors: {}, saving: false, errorMessage: null, onSave: jest.fn(), onBack: jest.fn(), ...over,
  });

  it('turns sharing on and off per part, both off to begin with', async () => {
    const p = props();
    await wrap(<EmergencyContactScreen {...p} />);
    expect(screen.getByTestId('emergency-share-contact').props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('emergency-share-medical').props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByTestId('emergency-share-contact'));
    expect(p.onShareContactChange).toHaveBeenCalledWith(true);
    await fireEvent.press(screen.getByTestId('emergency-share-medical'));
    expect(p.onShareMedicalChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('emergency-sharing-note')).toBeTruthy();
  });

  it('picks a blood group, and clears it by picking it again', async () => {
    const p = props({ bloodGroup: 'O+' });
    await wrap(<EmergencyContactScreen {...p} />);
    await fireEvent.press(screen.getByText('A-'));
    expect(p.onBloodGroupChange).toHaveBeenCalledWith('A-');
    await fireEvent.press(screen.getByText('O+'));
    expect(p.onBloodGroupChange).toHaveBeenCalledWith(null);
  });

  it('shows a notes error', async () => {
    await wrap(<EmergencyContactScreen {...props({ errors: { medicalNotes: 'Use 500 characters or fewer.' } })} />);
    expect(screen.getByText('Use 500 characters or fewer.')).toBeTruthy();
  });
});
