import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EMPTY_EMERGENCY_INFO, fetchEmergencyInfo, saveEmergencyInfo, validateEmergencyContact } from '@/data/emergencyContact';
import { fetchMyDocuments } from '@/data/myDocuments';
import { computeProfileStats, fetchProfileStats } from '@/data/profileStats';
import { AboutScreen } from '@/features/legal/AboutScreen';
import { HelpScreen } from '@/features/legal/HelpScreen';
import { EmergencyContactScreen } from '@/features/profile/EmergencyContactScreen';
import { MyDocumentsScreen } from '@/features/profile/MyDocumentsScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('profile stats', () => {
  const trip = (id: string, destination: string, start_date: string | null, end_date: string | null) => ({ id, destination, destination_label: null, start_date, end_date, status: 'planning' });

  it('counts trips, countries and cities of finished trips, and days already away (both ends counted, never past today)', () => {
    const rows = [
      trip('a', 'Goa', '2026-01-01', '2026-01-05'), // 5 days, finished
      trip('b', ' goa ', '2026-03-10', '2026-03-10'), // 1 day, same place again
      trip('c', 'Paris', '2026-06-08', '2026-06-20'), // under way: 3 days to today, not finished
      trip('d', 'Tokyo', '2026-09-01', '2026-09-09'), // not started
      trip('e', 'Kyoto', null, null), // no dates
    ];
    expect(computeProfileStats(rows, [], '2026-06-10')).toEqual({ trips: 5, countries: 1, cities: 1, daysAway: 9, flags: ['🇮🇳'] });
    expect(computeProfileStats([], [], '2026-06-10')).toEqual({ trips: 0, countries: 0, cities: 0, daysAway: 0, flags: [] });
  });

  it('reads the trips and stops the person can see', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [{ id: 't1', destination: 'Goa', destination_label: null, start_date: '2026-01-01', end_date: '2026-01-02', status: 'completed' }] }],
      'trip_stops.select': [{ data: [] }],
    });
    expect(await fetchProfileStats(client, '2026-06-10')).toEqual({ trips: 1, countries: 1, cities: 1, daysAway: 2, flags: ['🇮🇳'] });
    expect(calls.map((c) => c.table).sort()).toEqual(['trip_stops', 'trips', 'visited_places']);
    await expect(fetchProfileStats(fakeSupabase({ 'trips.select': [{ error: { message: 'x' } }] }).client, '2026-06-10')).rejects.toBeTruthy();
  });
});

describe('emergency contact', () => {
  it('needs both a name and a phone number, or neither', () => {
    expect(validateEmergencyContact({ name: '', phone: '' })).toBeNull();
    expect(validateEmergencyContact({ name: 'Asha', phone: '' })).toEqual({ phone: 'Enter their phone number.' });
    expect(validateEmergencyContact({ name: '', phone: '+91 98765 43210' })).toEqual({ name: 'Enter their name.' });
    expect(validateEmergencyContact({ name: 'Asha', phone: 'call me' })?.phone).toMatch(/phone number/);
    expect(validateEmergencyContact({ name: 'Asha', phone: '12' })?.phone).toMatch(/phone number/);
    expect(validateEmergencyContact({ name: 'x'.repeat(101), phone: '123456' })?.name).toMatch(/100/);
    expect(validateEmergencyContact({ name: 'Asha', phone: '1'.repeat(31) })?.phone).toMatch(/30/);
    expect(validateEmergencyContact({ name: 'Asha Rao', phone: '+91 (98765) 43-210' })).toBeNull();
  });

  it('loads, saves trimmed values, and clears when everything is empty', async () => {
    const row = { emergency_contact_name: 'Asha', emergency_contact_phone: '12345', blood_group: 'O+', medical_notes: 'Peanut allergy', share_emergency_contact: true, share_medical_info: false };
    expect(await fetchEmergencyInfo(fakeSupabase({ 'profiles.select': [{ data: row }] }).client, 'u1')).toEqual({
      name: 'Asha', phone: '12345', bloodGroup: 'O+', medicalNotes: 'Peanut allergy', shareContact: true, shareMedical: false,
    });
    expect(
      await fetchEmergencyInfo(
        fakeSupabase({ 'profiles.select': [{ data: { emergency_contact_name: null, emergency_contact_phone: null, blood_group: 'Z?', medical_notes: null, share_emergency_contact: false, share_medical_info: false } }] }).client,
        'u1',
      ),
    ).toEqual(EMPTY_EMERGENCY_INFO);

    const save = fakeSupabase({ 'profiles.update': [{ data: [{ id: 'u1' }] }, { data: [{ id: 'u1' }] }] });
    await saveEmergencyInfo(save.client, 'u1', { name: ' Asha ', phone: ' 12345 ', bloodGroup: 'A+', medicalNotes: '  Asthma ', shareContact: true, shareMedical: true });
    expect(save.calls[0].values).toMatchObject({
      emergency_contact_name: 'Asha', emergency_contact_phone: '12345', blood_group: 'A+', medical_notes: 'Asthma', share_emergency_contact: true, share_medical_info: true,
    });
    expect(save.calls[0].filters).toEqual([['eq', 'id', 'u1']]);
    // Nothing to share: the switches are saved off, whatever they were set to.
    await saveEmergencyInfo(save.client, 'u1', { ...EMPTY_EMERGENCY_INFO, name: ' ', shareContact: true, shareMedical: true });
    expect(save.calls[1].values).toMatchObject({
      emergency_contact_name: null, emergency_contact_phone: null, blood_group: null, medical_notes: null, share_emergency_contact: false, share_medical_info: false,
    });

    await expect(saveEmergencyInfo(fakeSupabase({ 'profiles.update': [{ data: [] }] }).client, 'u1', { ...EMPTY_EMERGENCY_INFO, name: 'A', phone: '123' })).rejects.toThrow(/not saved/);
  });

  it('shows the form and saves', async () => {
    const onSave = jest.fn();
    await renderScreen(
      <EmergencyContactScreen name="Asha" phone="123" onNameChange={jest.fn()} onPhoneChange={jest.fn()} bloodGroup={null} onBloodGroupChange={jest.fn()} medicalNotes="" onMedicalNotesChange={jest.fn()} shareContact={false} onShareContactChange={jest.fn()} shareMedical={false} onShareMedicalChange={jest.fn()} errors={{ phone: 'Enter a phone number' }} saving={false} errorMessage={null} onSave={onSave} onBack={jest.fn()} />,
    );
    expect(screen.getByText('Enter a phone number')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('emergency-contact-save'));
    expect(onSave).toHaveBeenCalled();
  });
});

describe('my documents', () => {
  it('works out progress from items still on the list and counts only your files', async () => {
    const { client, calls } = fakeSupabase({
      'trips.select': [{ data: [{ id: 't1', destination: 'Goa', start_date: '2026-06-01', end_date: '2026-06-05' }, { id: 't2', destination: 'Somewhere', start_date: null, end_date: null }] }],
      'trip_readiness.select': [{ data: [{ trip_id: 't1', item_key: 'photo-id' }, { trip_id: 't1', item_key: 'retired-item' }] }],
      'documents.select': [{ data: [{ trip_id: 't1' }, { trip_id: 't1' }] }],
    });
    const trips = await fetchMyDocuments(client, 'u1', 'en-US');
    expect(trips[0]).toMatchObject({ tripId: 't1', destination: 'Goa', dates: 'Jun 1 – Jun 5', done: 1, files: 2 });
    expect(trips[0].total).toBeGreaterThan(5);
    expect(trips[1]).toMatchObject({ tripId: 't2', done: 0, files: 0, dates: 'Dates not set' });
    expect(calls.find((c) => c.table === 'trip_readiness')?.filters).toEqual([['eq', 'user_id', 'u1']]);
    expect(calls.find((c) => c.table === 'documents')?.filters).toEqual([['eq', 'uploaded_by', 'u1']]);
  });

  it('lists trips and opens one; says so when there are none', async () => {
    const onOpenTrip = jest.fn();
    await renderScreen(<MyDocumentsScreen trips={[{ tripId: 't1', destination: 'Goa', dates: 'Jun 1 – Jun 5', done: 3, total: 12, files: 1 }]} onOpenTrip={onOpenTrip} onBack={jest.fn()} />);
    expect(screen.getByText('3 of 12 ready')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('my-documents-trip-t1'));
    expect(onOpenTrip).toHaveBeenCalledWith('t1');
  });

  it('shows an empty state', async () => {
    await renderScreen(<MyDocumentsScreen trips={[]} onOpenTrip={jest.fn()} onBack={jest.fn()} />);
    expect(screen.getByTestId('my-documents-empty')).toBeTruthy();
  });
});

describe('help and about', () => {
  it('shows answers, and hides the email button until an address is set', async () => {
    await renderScreen(<HelpScreen onBack={jest.fn()} onEmailSupport={jest.fn()} />);
    expect(screen.getByText('Who can see my documents?')).toBeTruthy();
    expect(screen.queryByTestId('help-email')).toBeNull();
  });

  it('emails support once an address is set', async () => {
    const onEmailSupport = jest.fn();
    await renderScreen(<HelpScreen onBack={jest.fn()} onEmailSupport={onEmailSupport} supportEmail="help@example.invalid" />);
    await fireEvent.press(screen.getByTestId('help-email'));
    expect(onEmailSupport).toHaveBeenCalledWith('help@example.invalid');
  });

  it('shows the version and links to privacy', async () => {
    const onOpenPrivacy = jest.fn();
    await renderScreen(<AboutScreen version="1.2.3" onBack={jest.fn()} onOpenPrivacy={onOpenPrivacy} />);
    expect(screen.getByText('Version 1.2.3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('about-privacy'));
    expect(onOpenPrivacy).toHaveBeenCalled();
    expect(screen.queryByTestId('about-credits')).toBeNull();
  });
});

describe('Profile page', () => {
  const base = { onSignOut: jest.fn(), signingOut: false, errorMessage: null };

  it('groups the links and shows the travel numbers', async () => {
    const calls: string[] = [];
    await renderScreen(
      <ProfileScreen
        {...base}
        profile={{ name: 'Asha Rao', email: 'asha@example.invalid', photoUrl: null }}
        stats={{ trips: 1, countries: 2, cities: 3, daysAway: 9, flags: ['🇮🇳', '🇻🇳'] }}
        onOpenTrailStamps={() => calls.push('stamps')}
        onOpenMyDocuments={() => calls.push('docs')}
        onOpenEmergencyContact={() => calls.push('emergency')}
        onOpenHelp={() => calls.push('help')}
        onOpenAbout={() => calls.push('about')}
        onOpenPrivacy={() => calls.push('privacy')}
        onDeleteAccount={() => calls.push('delete')}
      />,
    );
    expect(screen.getByLabelText('1 Trip')).toBeTruthy();
    expect(screen.getByLabelText('2 Countries')).toBeTruthy();
    expect(screen.getByLabelText('3 Cities')).toBeTruthy();
    expect(screen.getByText('2 countries · 3 cities')).toBeTruthy();
    expect(screen.getByLabelText('Trail Stamps, 2 countries · 3 cities')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-trail-stamps'));
    expect(screen.getByLabelText('9 Days away')).toBeTruthy();
    for (const title of ['Your travel', 'Help and about', 'Account']) expect(screen.getByText(title)).toBeTruthy();
    for (const id of ['profile-my-documents', 'profile-emergency-contact', 'profile-help', 'profile-about', 'profile-privacy', 'profile-delete-account']) {
      await fireEvent.press(screen.getByTestId(id));
    }
    expect(calls).toEqual(['stamps', 'docs', 'emergency', 'help', 'about', 'privacy', 'delete']);
  });

  it('leaves out numbers and groups that have nothing to show', async () => {
    await renderScreen(<ProfileScreen {...base} onOpenPrivacy={jest.fn()} />);
    expect(screen.queryByTestId('profile-stats')).toBeNull();
    expect(screen.queryByText('Your travel')).toBeNull();
    expect(screen.queryByText('Account')).toBeNull();
    expect(screen.getByText('Help and about')).toBeTruthy();
  });
});
