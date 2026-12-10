import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { VISA_RULES, type VisaRule } from '@/content/visaRules';
import { DESTINATIONS } from '@/data/destinations';
import {
  buildEntryCard,
  expiryCaution,
  fetchPassport,
  findRule,
  ruleKeyFor,
  savePassport,
  stayDays,
  validatePassport,
  type EntryInput,
} from '@/data/visaHints';
import { PassportScreen, type PassportScreenProps } from '@/features/profile/PassportScreen';
import { ReadinessPanel } from '@/features/documents/ReadinessPanel';
import { buildReadinessView } from '@/data/readiness';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

const rule = (o: Partial<VisaRule> = {}): VisaRule => ({
  passport: 'India', destination: 'Thailand', kind: 'visa-free', maxDays: 30, source: 'https://official.invalid/th', verified: true, checkedOn: '2026-12-01', ...o,
});
const input = (o: Partial<EntryInput> = {}): EntryInput => ({
  enabled: true, passportCountry: 'India', passportExpiresOn: null, destination: 'Bangkok', startDate: '2027-02-01', endDate: '2027-02-20',
  today: '2026-12-11', locale: 'en-IN', rules: [rule()], ...o,
});

describe('the shipped rules table', () => {
  it('is honest: a row counts only with a source and a check date, and drafts are not shown', () => {
    for (const r of VISA_RULES) {
      expect(r.source).toMatch(/^https:\/\//);
      if (r.verified) expect(r.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    // Nothing is shown until a person has checked it against the official site.
    expect(findRule('India', 'Thailand', '2026-12-11')).toBeNull();
  });
  it('has one row per passport and destination, for destinations the app knows', () => {
    const keys = VISA_RULES.map((r) => `${r.passport}>${r.destination}`);
    expect(new Set(keys).size).toBe(keys.length);
    const countries = new Set(DESTINATIONS.map((d) => d.country));
    for (const r of VISA_RULES) expect(r.destination === 'Schengen area' || countries.has(r.destination)).toBe(true);
  });
});

describe('stay length and rule lookup', () => {
  it('counts both the first and last day', () => {
    expect(stayDays('2027-02-01', '2027-02-01')).toBe(1);
    expect(stayDays('2027-02-01', '2027-02-20')).toBe(20);
    expect(stayDays(null, '2027-02-20')).toBeNull();
    expect(stayDays('2027-02-20', '2027-02-01')).toBeNull();
    expect(stayDays('nonsense', '2027-02-01')).toBeNull();
  });
  it('gives Schengen countries one shared row', () => {
    expect(ruleKeyFor('France')).toBe('Schengen area');
    expect(ruleKeyFor('Japan')).toBe('Japan');
    expect(ruleKeyFor(null)).toBeNull();
  });
  it('ignores drafts and rows without a date, and flags old ones', () => {
    expect(findRule('India', 'Thailand', '2026-12-11', [rule({ verified: false })])).toBeNull();
    expect(findRule('India', 'Thailand', '2026-12-11', [rule({ checkedOn: null })])).toBeNull();
    expect(findRule('Nepal', 'Thailand', '2026-12-11', [rule()])).toBeNull();
    expect(findRule('India', 'Thailand', '2026-12-11', [rule()])?.stale).toBe(false);
    expect(findRule('India', 'Thailand', '2026-12-11', [rule({ checkedOn: '2026-09-12' })])?.stale).toBe(false); // exactly 90 days
    expect(findRule('India', 'Thailand', '2026-12-11', [rule({ checkedOn: '2026-09-11' })])?.stale).toBe(true); // 91 days
  });
});

describe('the entry card', () => {
  it('is off when the switch is off', () => {
    expect(buildEntryCard(input({ enabled: false }))).toBeNull();
  });
  it('invites adding a passport country when there is none', () => {
    const card = buildEntryCard(input({ passportCountry: null }))!;
    expect(card.askPassport).toBe(true);
    expect(card.lines).toEqual([]);
  });
  it('says a trip within the limit usually needs no visa, with the check date and link', () => {
    const card = buildEntryCard(input())!;
    expect(card.lines[0]).toBe('Usually no visa for stays up to 30 days. Your trip is 20 days.');
    expect(card.lines.at(-1)).toMatch(/^Checked on .*2026/);
    expect(card.sourceUrl).toBe('https://official.invalid/th');
    expect(card.footnote).toMatch(/Rules change/);
  });
  it('the day at the limit is fine, one day over is not', () => {
    expect(buildEntryCard(input({ endDate: '2027-03-02' }))!.lines[0]).toMatch(/up to 30 days. Your trip is 30 days/);
    expect(buildEntryCard(input({ endDate: '2027-03-03' }))!.lines[0]).toMatch(/longer than the usual 30 days.*visa is likely needed/);
  });
  it('still says the limit when the trip has no dates', () => {
    expect(buildEntryCard(input({ startDate: null, endDate: null }))!.lines[0]).toBe('Usually no visa for stays up to 30 days.');
  });
  it('words each kind of rule', () => {
    const say = (r: Partial<VisaRule>) => buildEntryCard(input({ rules: [rule(r)] }))!.lines[0];
    expect(say({ kind: 'e-visa', maxDays: undefined })).toMatch(/e-visa is usually needed/);
    expect(say({ kind: 'eta', maxDays: undefined })).toMatch(/electronic travel authorisation/);
    expect(say({ kind: 'visa-required', maxDays: undefined })).toMatch(/visa is usually needed/);
    expect(say({ kind: 'visa-on-arrival', maxDays: 30 })).toMatch(/visa on arrival is usually available, for up to 30 days/);
    expect(say({ kind: 'visa-free', maxDays: undefined })).toMatch(/Usually no visa is needed/);
    expect(buildEntryCard(input({ rules: [rule({ note: 'Keep your booking ready.' })] }))!.lines).toContain('Keep your booking ready.');
  });
  it('gives no verdict for a stale row, and says so', () => {
    const card = buildEntryCard(input({ rules: [rule({ checkedOn: '2026-01-01' })] }))!;
    expect(card.lines[0]).toMatch(/may be out of date/);
    expect(card.lines.join(' ')).not.toMatch(/Usually/);
    expect(card.sourceUrl).toBe('https://official.invalid/th');
  });
  it('says we have nothing yet, without guessing, when no verified row exists', () => {
    const card = buildEntryCard(input({ rules: [] }))!;
    expect(card.lines[0]).toMatch(/don't have entry hints for India passports to Thailand yet/);
    expect(card.sourceUrl).toBeNull();
    expect(buildEntryCard(input({ destination: 'Some typed place', rules: [] }))!.lines[0]).toMatch(/to Some typed place yet/);
  });
});

describe('passport expiry caution', () => {
  const caution = (expiresOn: string | null, end = '2027-02-20') => expiryCaution(expiresOn, '2027-02-01', end, '2026-12-11', 'en-IN');
  it('warns when it expires before the trip ends', () => {
    expect(caution('2027-02-10')).toMatch(/before this trip ends/);
  });
  it('warns inside six months after the trip, not at or beyond it', () => {
    expect(caution('2027-08-19')).toMatch(/less than 6 months/);
    expect(caution('2027-08-20')).toBeNull();
    expect(caution('2031-04-18')).toBeNull();
  });
  it('says nothing without a usable date', () => {
    expect(caution(null)).toBeNull();
    expect(caution('soon')).toBeNull();
  });
  it('appears on the card even when there is no rule, and when there is no passport country', () => {
    expect(buildEntryCard(input({ passportExpiresOn: '2027-02-10', rules: [] }))!.cautions).toHaveLength(1);
    expect(buildEntryCard(input({ passportCountry: null, passportExpiresOn: '2027-02-10' }))!.cautions).toHaveLength(1);
  });
});

describe('passport details', () => {
  it('both fields are optional; a date must be a real day', () => {
    expect(validatePassport({ country: '', expiresOn: '' })).toBeNull();
    expect(validatePassport({ country: 'India', expiresOn: '2031-04-18' })).toBeNull();
    expect(validatePassport({ country: 'I', expiresOn: '' })?.country).toBeTruthy();
    expect(validatePassport({ country: 'India', expiresOn: '2031-02-30' })?.expiresOn).toBeTruthy();
    expect(validatePassport({ country: 'India', expiresOn: '18/04/2031' })?.expiresOn).toBeTruthy();
  });
  it('reads and saves, removing empty fields', async () => {
    const read = fakeSupabase({ 'profiles.select': [{ data: { passport_country: 'India', passport_expires_on: '2031-04-18' } }] });
    await expect(fetchPassport(read.client, 'u1')).resolves.toEqual({ country: 'India', expiresOn: '2031-04-18' });
    const save = fakeSupabase({ 'profiles.update': [{ data: [{ id: 'u1' }] }] });
    await savePassport(save.client, 'u1', { country: ' India ', expiresOn: '' });
    expect(save.calls[0].values).toMatchObject({ passport_country: 'India', passport_expires_on: null });
    const missing = fakeSupabase({ 'profiles.update': [{ data: [] }] });
    await expect(savePassport(missing.client, 'u1', { country: 'India', expiresOn: '' })).rejects.toThrow('not saved');
  });
});

describe('screens', () => {
  const view = buildReadinessView('Bangkok', [{ id: 'u1', name: 'Asha', photoUrl: null, isOwner: true, isMe: true, joinedLabel: 'x' }], []);
  it('shows the entry card in Ready to go with its links', async () => {
    const onEdit = jest.fn();
    const onSource = jest.fn();
    await renderScreen(
      <ReadinessPanel view={view} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} entry={buildEntryCard(input({ passportExpiresOn: '2027-02-10' }))} onEditPassport={onEdit} onOpenEntrySource={onSource} />,
    );
    expect(screen.getByTestId('entry-verdict')).toHaveTextContent(/Usually no visa/);
    expect(screen.getByTestId('entry-caution')).toHaveTextContent(/before this trip ends/);
    await press('entry-source');
    await press('entry-edit-passport');
    expect(onSource).toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalled();
  });
  it('asks for the passport when it is missing, and shows nothing when switched off', async () => {
    await renderScreen(<ReadinessPanel view={view} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} entry={buildEntryCard(input({ passportCountry: null }))} onEditPassport={jest.fn()} />);
    expect(screen.getByTestId('entry-ask-passport')).toBeTruthy();
    expect(screen.getByTestId('entry-edit-passport')).toHaveTextContent('Add passport details');
  });
  it('shows no card at all when hints are off', async () => {
    await renderScreen(<ReadinessPanel view={view} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} entry={buildEntryCard(input({ enabled: false }))} />);
    expect(screen.queryByTestId('entry-hint')).toBeNull();
  });

  const passportProps = (o: Partial<PassportScreenProps> = {}): PassportScreenProps => ({
    country: '', onCountryChange: jest.fn(), expiresOn: '', onExpiresOnChange: jest.fn(), errors: {}, saving: false, errorMessage: null, onSave: jest.fn(), onBack: jest.fn(), ...o,
  });
  it('lets you search for a country, choose it, type the date and save', async () => {
    const p = passportProps();
    await renderScreen(<PassportScreen {...p} />);
    await fireEvent.changeText(screen.getByTestId('passport-country-search'), 'ind');
    await press('passport-country-option-India');
    expect(p.onCountryChange).toHaveBeenCalledWith('India');
    await fireEvent.changeText(screen.getByTestId('passport-expiry'), '2031-04-18');
    expect(p.onExpiresOnChange).toHaveBeenCalledWith('2031-04-18');
    await press('passport-save');
    expect(p.onSave).toHaveBeenCalled();
  });
  it('shows the saved country, and can change or remove it', async () => {
    const p = passportProps({ country: 'India', expiresOn: '2031-04-18' });
    await renderScreen(<PassportScreen {...p} />);
    expect(screen.getByTestId('passport-country')).toHaveTextContent('India');
    await press('passport-clear-country');
    expect(p.onCountryChange).toHaveBeenCalledWith('');
  });
});
