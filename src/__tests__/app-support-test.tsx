/** Settings, "Report a problem" and the error log: the app side of what the admin portal will use. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DEFAULT_SETTINGS, fetchAppSettings, isOlderVersion, visibleBanner, type AppSettings } from '@/data/appSettings';
import { joinTripWithInvite } from '@/data/invites';
import { sendErrorRecord, sendProblemReport, validateReport } from '@/data/support';
import { UpdateRequiredScreen } from '@/features/common/UpdateRequiredScreen';
import { InviteScreen } from '@/features/invites/InviteScreen';
import { HelpScreen } from '@/features/legal/HelpScreen';
import { ReportProblemScreen, type ReportProblemScreenProps } from '@/features/legal/ReportProblemScreen';
import { getAppSettings, refreshAppSettings, setAppSettings } from '@/lib/appSettingsStore';
import { getLastError, loggingFetch, noteCrash, noteRequestFailure, resetErrorLog, scrub, setCurrentScreen, setErrorSink, type ErrorRecord } from '@/lib/errorLog';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

afterEach(async () => {
  await act(async () => setAppSettings(DEFAULT_SETTINGS));
  resetErrorLog();
  await AsyncStorage.clear();
});

describe('app settings', () => {
  const row = {
    invites_enabled: false,
    uploads_enabled: true,
    polls_enabled: false,
    visa_hints_enabled: true,
    banner_message: 'Back soon',
    banner_ends_at: null,
    min_version: '2.0.0',
  };

  it('reads the single row, and falls back to everything on without one', async () => {
    const fake = fakeSupabase({ 'app_settings.select': [{ data: row }] });
    expect(await fetchAppSettings(fake.client)).toEqual({
      invitesEnabled: false,
      uploadsEnabled: true,
      pollsEnabled: false,
      visaHintsEnabled: true,
      bannerMessage: 'Back soon',
      bannerEndsAt: null,
      minVersion: '2.0.0',
    });
    expect(await fetchAppSettings(fakeSupabase({}).client)).toEqual(DEFAULT_SETTINGS);
  });

  it('hides a banner once it has ended', () => {
    const settings: AppSettings = { ...DEFAULT_SETTINGS, bannerMessage: 'Hello', bannerEndsAt: '2027-01-02T00:00:00Z' };
    expect(visibleBanner(settings, Date.parse('2027-01-01T00:00:00Z'))).toBe('Hello');
    expect(visibleBanner(settings, Date.parse('2027-01-03T00:00:00Z'))).toBeNull();
    expect(visibleBanner(DEFAULT_SETTINGS)).toBeNull();
  });

  it('only asks for an update when the version is really older', () => {
    expect(isOlderVersion('1.0.0', '1.0.1')).toBe(true);
    expect(isOlderVersion('1.9.0', '1.10.0')).toBe(true);
    expect(isOlderVersion('2.0.0', '1.9.9')).toBe(false);
    expect(isOlderVersion('1.0.0', '1.0.0')).toBe(false);
    expect(isOlderVersion('1.0.0', null)).toBe(false);
    expect(isOlderVersion('1.0.0', 'two')).toBe(false);
  });

  it('keeps the last copy for when there is no signal', async () => {
    const paused = { ...DEFAULT_SETTINGS, uploadsEnabled: false };
    await refreshAppSettings(async () => paused);
    expect(getAppSettings()).toEqual(paused);

    setAppSettings(DEFAULT_SETTINGS); // as after a restart
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await refreshAppSettings(async () => {
      throw new Error('offline');
    });
    expect(getAppSettings()).toEqual(paused);
    warn.mockRestore();
  });
});

describe('error log', () => {
  const records: ErrorRecord[] = [];
  beforeEach(() => {
    records.length = 0;
    setErrorSink(async (record) => void records.push(record));
    setCurrentScreen('trips/[tripId]/budget');
  });

  it('removes anything that could identify someone', () => {
    const cleaned = scrub('No row "Hotel Sakura" for asha@example.invalid at https://x.invalid/a?token=1 id 3f2b8c1a-1111-2222-3333-444455556666 pin 998877');
    expect(cleaned).toBe('No row [text] for [email] at [link] id [id] pin [number]');
    expect(scrub('x'.repeat(500))).toHaveLength(200);
  });

  it('records a crash once, with the screen pattern', () => {
    noteCrash(new TypeError("Cannot read 'Goa'"));
    noteCrash(new TypeError("Cannot read 'Goa'"));
    expect(records).toEqual([{ kind: 'crash', name: 'TypeError', code: null, detail: 'Cannot read [text]', screen: 'trips/[tripId]/budget' }]);
    expect(getLastError()).toBe('TypeError · trips/[tripId]/budget');
  });

  it('records refused data requests but not sign-in, reads of ids or its own table', () => {
    noteRequestFailure('POST', 'https://p.invalid/rest/v1/rpc/join_trip_with_invite', 400, 'P0002');
    noteRequestFailure('POST', 'https://p.invalid/storage/v1/object/trip-documents/abc/passport.pdf', 403, null);
    noteRequestFailure('POST', 'https://p.invalid/auth/v1/token', 400, 'invalid_credentials');
    noteRequestFailure('POST', 'https://p.invalid/rest/v1/app_errors', 400, null);
    expect(records.map((r) => [r.name, r.code])).toEqual([
      ['POST join_trip_with_invite', '400 P0002'],
      ['POST file', '403'],
    ]);
  });

  it('stops after 20 different errors in one run', () => {
    for (let i = 0; i < 30; i += 1) noteRequestFailure('GET', `/rest/v1/table_${i}`, 500, null);
    expect(records).toHaveLength(20);
  });

  it('passes responses through and keeps only the code, never the body or the query', async () => {
    const response = { status: 409, clone: () => ({ json: async () => ({ code: '23505', details: 'Key (name)=(Asha) exists' }) }) };
    const fetcher = loggingFetch((async () => response) as unknown as typeof fetch);
    expect(await fetcher('https://p.invalid/rest/v1/expenses?description=eq.Dinner', { method: 'POST' })).toBe(response);
    expect(records).toEqual([{ kind: 'request', name: 'POST expenses', code: '409 23505', detail: null, screen: 'trips/[tripId]/budget' }]);
  });
});

describe('sending', () => {
  it('sends a trimmed report and never reads it back', async () => {
    const fake = fakeSupabase({});
    await sendProblemReport(fake.client, { message: '  It froze  ', screen: null, lastError: null, appVersion: '1.0.0', platform: 'android 15' });
    expect(fake.calls).toEqual([
      { table: 'problem_reports', op: 'insert', filters: [], values: { message: 'It froze', screen: null, app_version: '1.0.0', platform: 'android 15', last_error: null } },
    ]);
  });

  it('checks the message', () => {
    expect(validateReport('   ')).toBe('Tell us what happened.');
    expect(validateReport('x'.repeat(2001))).toContain('2000');
    expect(validateReport('Broken')).toBeNull();
  });

  it('sends an error record with the app version', async () => {
    const fake = fakeSupabase({});
    await sendErrorRecord(fake.client, { kind: 'crash', name: 'Error', code: null, detail: null, screen: null }, { appVersion: '1.0.0', platform: 'web' });
    expect(fake.calls[0]).toMatchObject({ table: 'app_errors', values: { kind: 'crash', app_version: '1.0.0', platform: 'web' } });
  });

  it('says invites are paused when joining is refused for that reason', async () => {
    const fake = fakeSupabase({ 'rpc.join_trip_with_invite': [{ error: { code: 'TM001', message: 'paused' } }] });
    await expect(joinTripWithInvite(fake.client, 'token')).rejects.toThrow('Invites are paused for the moment.');
  });
});

describe('screens', () => {
  const props: ReportProblemScreenProps = { message: 'Broken', onChange: jest.fn(), sending: false, sent: false, errorMessage: null, onSend: jest.fn(), onBack: jest.fn() };

  it('sends from the report screen, then thanks', async () => {
    const onSend = jest.fn();
    const form = await show(<ReportProblemScreen {...props} onSend={onSend} />);
    await fireEvent.press(form.getByTestId('report-problem-send'));
    expect(onSend).toHaveBeenCalled();

    const done = await show(<ReportProblemScreen {...props} sent />);
    expect(done.getByTestId('report-problem-thanks')).toBeTruthy();
    expect(done.queryByTestId('report-problem-input')).toBeNull();
  });

  it('opens it from Help', async () => {
    const onReportProblem = jest.fn();
    const help = await show(<HelpScreen onBack={jest.fn()} onReportProblem={onReportProblem} />);
    await fireEvent.press(help.getByTestId('help-report'));
    expect(onReportProblem).toHaveBeenCalled();
  });

  it('shows the banner and a paused switch as soon as the settings change', async () => {
    const onCreate = jest.fn();
    const view = await show(
      <InviteScreen destination="Goa" link={null} expiresLabel={null} working={false} errorMessage={null} onCreate={onCreate} onShare={jest.fn()} onReset={jest.fn()} onBack={jest.fn()} />,
    );
    expect(view.queryByTestId('app-banner')).toBeNull();
    await act(async () => setAppSettings({ ...DEFAULT_SETTINGS, invitesEnabled: false, bannerMessage: 'Back soon' }));
    expect(view.getByTestId('app-banner')).toBeTruthy();
    expect(view.getByTestId('invite-paused')).toBeTruthy();
    await fireEvent.press(view.getByTestId('invite-create'));
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('offers the emergency card next to the forced update', async () => {
    const onEmergencyCard = jest.fn();
    const view = await show(<UpdateRequiredScreen onUpdate={jest.fn()} onEmergencyCard={onEmergencyCard} />);
    await fireEvent.press(view.getByTestId('update-required-emergency'));
    expect(onEmergencyCard).toHaveBeenCalled();
  });
});
