import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SAMPLE_TRAVELLERS, sampleReadiness } from '@/__fixtures__/readiness';
import { buildReadinessList, readinessItemCount, readinessList } from '@/content/readiness';
import { DESTINATIONS, destinationCountry, destinationTags, searchDestinations } from '@/data/destinations';
import { setDocumentShared } from '@/data/documents';
import { buildReadinessView, fetchDocumentsPageData, setReady } from '@/data/readiness';
import { ReadinessPanel } from '@/features/documents/ReadinessPanel';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderUi = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('destinations', () => {
  it('has unique ids, names and keys that suit the database', () => {
    expect(new Set(DESTINATIONS.map((d) => d.id)).size).toBe(DESTINATIONS.length);
    expect(new Set(DESTINATIONS.map((d) => d.name)).size).toBe(DESTINATIONS.length);
    expect(DESTINATIONS.length).toBeGreaterThanOrEqual(200);
    expect(DESTINATIONS.filter((d) => d.country === 'India').length).toBeGreaterThanOrEqual(100);
  });

  it('finds places by name, then country, with name matches first', () => {
    expect(searchDestinations('par')[0].name).toBe('Paris');
    expect(searchDestinations('switz', 10).map((d) => d.name)).toEqual(['Switzerland', 'Zurich', 'Lucerne']);
    expect(searchDestinations('united', 10).every((d) => d.country.startsWith('United'))).toBe(true);
    expect(searchDestinations('')).toEqual([]);
    expect(destinationCountry('paris')).toBe('France');
    expect(destinationTags('Maldives')).toContain('beach');
    expect(destinationCountry('Somewhere Else')).toBeNull();
  });
});

describe('readiness lists', () => {
  const keysOf = (destination: string) => readinessList(destination).sections.flatMap((s) => s.items.map((i) => i.key));
  const keysFor = (destination: string, country: string | null, tags: Parameters<typeof buildReadinessList>[2]) =>
    buildReadinessList(destination, country, tags).sections.flatMap((x) => x.items.map((i) => i.key));

  it('uses well-formed, unique item keys for every destination', () => {
    for (const name of [...DESTINATIONS.map((d) => d.name), 'Somewhere Else']) {
      const keys = keysOf(name);
      expect(new Set(keys).size).toBe(keys.length);
      for (const key of keys) expect(key).toMatch(/^[a-z0-9._-]{1,60}$/);
    }
  });

  it('asks for a passport abroad and photo ID at home', () => {
    expect(keysOf('Paris')).toContain('passport-valid');
    expect(keysFor('Jaipur', 'India', ['city'])).toContain('photo-id');
    expect(keysFor('Jaipur', 'India', ['city'])).not.toContain('passport-valid');
  });

  it('adds visa paperwork for visa-heavy places, with the official source', () => {
    const paris = readinessList('Paris');
    expect(paris.sections.map((s) => s.id)).toEqual(['identity', 'entry', 'money', 'health', 'carry']);
    expect(keysOf('Paris')).toEqual(expect.arrayContaining(['visa', 'visa-bank', 'visa-insurance']));
    expect(paris.source.url).toMatch(/^https:\/\//);
    expect(keysOf('Bangkok')).not.toContain('visa-bank');
    expect(readinessList('Somewhere Else').source.url).toBeNull();
    expect(readinessList('Singapore').source.url).toMatch(/^https:\/\//);
  });

  it('asks for permits in permit places in India, and no visa section elsewhere in India', () => {
    expect(keysFor('Tawang', 'India', ['hills'])).toContain('permit');
    expect(keysFor('Jaipur', 'India', ['city'])).not.toContain('permit');
    expect(buildReadinessList('Jaipur', 'India', ['city']).sections.map((s) => s.id)).not.toContain('entry');
  });

  it('packs for the kind of place', () => {
    expect(keysOf('Maldives')).toContain('carry-sunscreen');
    expect(keysOf('Switzerland')).toEqual(expect.arrayContaining(['carry-layers', 'carry-thermals']));
    expect(keysOf('Dubai')).toContain('carry-sun-protection');
    expect(keysOf('Kyoto')).toContain('carry-modest');
    expect(keysOf('Paris')).toContain('carry-adapter');
    expect(keysFor('Jaipur', 'India', ['city'])).not.toContain('carry-adapter');
    expect(readinessItemCount(readinessList('Somewhere Else'))).toBeGreaterThan(10);
  });
});

describe('readiness view', () => {
  it('shows who has ticked each item and each traveller’s progress, you first', () => {
    const view = sampleReadiness();
    const passport = view.sections[0].items.find((i) => i.key === 'passport-valid')!;
    expect(passport.done).toBe(true);
    expect(passport.readyBy.map((p) => p.name)).toEqual(['Asha', 'Ravi']);
    expect(view.sections[0].items.find((i) => i.key === 'tickets')).toMatchObject({ done: false });
    expect(view.progress.map((p) => [p.name, p.done])).toEqual([['Asha', 1], ['Ravi', 2]]);
    expect(view.progress[0].total).toBe(view.progress[1].total);
  });

  it('ignores ticks from people who left the trip or items that no longer exist', () => {
    const view = buildReadinessView('Paris', SAMPLE_TRAVELLERS, [
      { userId: 'gone', itemKey: 'passport-valid' },
      { userId: 'u2', itemKey: 'not-an-item' },
    ]);
    expect(view.sections[0].items[0].readyBy).toEqual([]);
    expect(view.progress.find((p) => p.name === 'Ravi')!.done).toBe(0);
  });
});

describe('readiness data', () => {
  it('ticks and unticks your own item', async () => {
    const tick = fakeSupabase({});
    await setReady(tick.client, 'trip-1', 'u1', 'tickets', true);
    expect(tick.calls[0]).toMatchObject({ table: 'trip_readiness', op: 'insert', values: { trip_id: 'trip-1', user_id: 'u1', item_key: 'tickets' } });

    const untick = fakeSupabase({});
    await setReady(untick.client, 'trip-1', 'u1', 'tickets', false);
    expect(untick.calls[0]).toMatchObject({ op: 'delete' });
    expect(untick.calls[0].filters).toEqual([['eq', 'trip_id', 'trip-1'], ['eq', 'user_id', 'u1'], ['eq', 'item_key', 'tickets']]);
  });

  it('treats an already-ticked item as done but reports real errors', async () => {
    const dup = fakeSupabase({ 'trip_readiness.insert': [{ error: { code: '23505', message: 'duplicate' } }] });
    await expect(setReady(dup.client, 'trip-1', 'u1', 'tickets', true)).resolves.toBeUndefined();
    const denied = fakeSupabase({ 'trip_readiness.insert': [{ error: { code: '42501', message: 'denied' } }] });
    await expect(setReady(denied.client, 'trip-1', 'u1', 'tickets', true)).rejects.toEqual({ code: '42501', message: 'denied' });
  });

  it('loads documents, travellers and ticks together', async () => {
    const { client } = fakeSupabase({
      'trips.select': [{ data: { id: 'trip-1', owner_id: 'u1', destination: 'Paris' } }, { data: { destination: 'Paris' } }],
      'documents.select': [{ data: [] }],
      'rpc.list_trip_travellers': [{ data: [{ user_id: 'u1', display_name: 'Asha', avatar_path: null, is_owner: true, joined_at: '2026-06-01T00:00:00Z' }] }],
      'trip_readiness.select': [{ data: [{ user_id: 'u1', item_key: 'tickets' }] }],
    });
    const data = await fetchDocumentsPageData(client, 'trip-1', 'u1', 'en-IN');
    expect(data.ticks).toEqual([{ userId: 'u1', itemKey: 'tickets' }]);
    expect(data.travellers[0]).toMatchObject({ name: 'Asha', isMe: true });
    expect(data.documents.trip.destination).toBe('Paris');
  });

  it('changes sharing, and says so when nothing changed', async () => {
    const ok = fakeSupabase({ 'documents.update': [{ data: [{ id: 'd1' }] }] });
    await setDocumentShared(ok.client, 'd1', true);
    expect(ok.calls[0]).toMatchObject({ table: 'documents', op: 'update', values: { shared: true } });
    const none = fakeSupabase({ 'documents.update': [{ data: [] }] });
    await expect(setDocumentShared(none.client, 'd1', true)).rejects.toThrow('not yours');
  });
});

describe('ReadinessPanel', () => {
  it('shows your progress, everyone else’s, and ticks an item on tap', async () => {
    const onToggle = jest.fn();
    await renderUi(<ReadinessPanel view={sampleReadiness()} busyKeys={new Set()} onToggle={onToggle} onOpenSource={jest.fn()} />);
    expect(screen.getByTestId('readiness-progress').props.children.join('')).toMatch(/^1 of \d+ ready$/);
    expect(screen.getByTestId('readiness-person-u2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('readiness-section-toggle-identity'));
    await fireEvent.press(screen.getByTestId('readiness-item-tickets'));
    expect(onToggle).toHaveBeenCalledWith('tickets');
    expect(screen.getByTestId('readiness-item-passport-valid').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('readiness-item-tickets').props.accessibilityState.checked).toBe(false);
  });

  it('ignores taps while an item is saving and opens the official source', async () => {
    const onToggle = jest.fn();
    const onOpenSource = jest.fn();
    await renderUi(<ReadinessPanel view={sampleReadiness()} busyKeys={new Set(['tickets'])} onToggle={onToggle} onOpenSource={onOpenSource} />);
    await fireEvent.press(screen.getByTestId('readiness-section-toggle-identity'));
    await fireEvent.press(screen.getByTestId('readiness-item-tickets'));
    expect(onToggle).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('readiness-source'));
    expect(onOpenSource).toHaveBeenCalled();
  });

  it('starts with every section closed, opens one on tap, and closes it again', async () => {
    await renderUi(<ReadinessPanel view={sampleReadiness()} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} />);
    expect(screen.queryByTestId('readiness-item-tickets')).toBeNull();
    expect(screen.getByTestId('readiness-section-toggle-identity').props.accessibilityState.expanded).toBe(false);
    await fireEvent.press(screen.getByTestId('readiness-section-toggle-identity'));
    expect(screen.getByTestId('readiness-item-tickets')).toBeTruthy();
    expect(screen.getByTestId('readiness-section-toggle-identity').props.accessibilityState.expanded).toBe(true);
    await fireEvent.press(screen.getByTestId('readiness-section-toggle-identity'));
    expect(screen.queryByTestId('readiness-item-tickets')).toBeNull();
  });

  it('shows which sections are finished and which are not, even while closed', async () => {
    const identityKeys = readinessList('Paris').sections.find((s) => s.id === 'identity')!.items.map((i) => i.key);
    const view = buildReadinessView('Paris', [SAMPLE_TRAVELLERS[0]], identityKeys.map((itemKey) => ({ userId: SAMPLE_TRAVELLERS[0].id, itemKey })));
    await renderUi(<ReadinessPanel view={view} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} />);
    expect(screen.getByTestId('readiness-section-status-identity').props.children).toBe('Done');
    expect(screen.getByTestId('readiness-section-toggle-identity').props.accessibilityLabel).toMatch(/all ready, closed$/);
    expect(screen.getByTestId('readiness-section-status-money').props.children).toMatch(/^0 of [0-9]+$/);
    expect(screen.getByTestId('readiness-section-toggle-money').props.accessibilityLabel).toMatch(/0 of [0-9]+ ready, closed$/);
  });

  it('explains that others appear once they join, when you are alone', async () => {
    const solo = buildReadinessView('Paris', [SAMPLE_TRAVELLERS[0]], []);
    await renderUi(<ReadinessPanel view={solo} busyKeys={new Set()} onToggle={jest.fn()} onOpenSource={jest.fn()} />);
    expect(screen.getByText(/Only the ticks are shared, never your documents/)).toBeTruthy();
  });
});

describe('entry items by country', () => {
  const keys = (destination: string) => readinessList(destination).sections.flatMap((s) => s.items.map((i) => i.key));

  it('asks for the arrival paperwork of the country, not one general line', () => {
    expect(keys('Bangkok')).toContain('entry-thailand');
    expect(keys('Singapore')).toContain('entry-singapore');
    expect(keys('Tokyo')).toContain('entry-japan');
    expect(keys('Maldives')).toContain('entry-maldives');
    expect(keys('Bangkok')).not.toContain('arrival-card');
    expect(keys('Bangkok')).not.toContain('entry-singapore');
  });

  it('keeps the general line for countries without specific entry items, and none for Indian places', () => {
    expect(keys('Paris')).toContain('arrival-card');
    expect(keys('Somewhere Else')).toContain('arrival-card');
    expect(keys('Jaipur').some((k) => k.startsWith('entry-') || k === 'arrival-card' || k === 'visa')).toBe(false);
  });

  it('gives different lists for different countries, and every key is unique within a list', () => {
    const countries = [...new Set(DESTINATIONS.map((d) => d.country))];
    const lists = new Set(DESTINATIONS.filter((d, i, all) => all.findIndex((x) => x.country === d.country) === i).map((d) => keys(d.name).join(',')));
    expect(lists.size).toBeGreaterThan(countries.length / 3);
    for (const d of DESTINATIONS) {
      const k = keys(d.name);
      expect(new Set(k).size).toBe(k.length);
      expect(k.every((key) => /^[a-z0-9._-]{1,60}$/.test(key))).toBe(true);
    }
  });
});
