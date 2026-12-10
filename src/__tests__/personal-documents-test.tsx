import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  acceptHealthNotice,
  addPersonalDocumentToTrip,
  deletePersonalDocument,
  fetchHealthNoticeAccepted,
  fetchPersonalDocuments,
  fileNameOf,
  getPersonalDocumentLink,
  healthDocuments,
  removeAllPersonalFiles,
  summariseHealth,
  uploadPersonalDocument,
  type PersonalDocument,
} from '@/data/personalDocuments';
import { EmergencyCardScreen } from '@/features/emergency/EmergencyCardScreen';
import { MyDocumentsScreen } from '@/features/profile/MyDocumentsScreen';
import type { GeneralDocsProps } from '@/features/profile/GeneralDocumentsPanel';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

const ROW = { id: 'd1', title: 'Passport', category: 'identity', mime_type: 'application/pdf', size_bytes: 1000, created_at: '2026-06-10T12:00:00Z', storage_path: 'u1/1-abc-passport.pdf', user_id: 'u1' };
const DOC: PersonalDocument = { id: 'd1', title: 'Passport', category: 'identity', mimeType: 'application/pdf', sizeBytes: 1000, createdAt: ROW.created_at, storagePath: ROW.storage_path };
const FILE = { name: 'passport.pdf', mimeType: 'application/pdf', sizeBytes: 1000 };

describe('general documents data', () => {
  it('lists mine, falling back to "other" for an unknown category', async () => {
    const { client } = fakeSupabase({ 'personal_documents.select': [{ data: [ROW, { ...ROW, id: 'd2', category: 'mystery' }] }] });
    const docs = await fetchPersonalDocuments(client);
    expect(docs.map((d) => [d.id, d.category, d.storagePath])).toEqual([['d1', 'identity', ROW.storage_path], ['d2', 'other', ROW.storage_path]]);
  });

  it('uploads into my own folder, then records it', async () => {
    const { client, calls } = fakeSupabase({ 'personal_documents.insert': [{ data: ROW }] });
    const doc = await uploadPersonalDocument(client, 'u1', ' Passport ', 'identity', FILE, new ArrayBuffer(8));
    expect(doc.title).toBe('Passport');
    const upload = calls.find((c) => c.table === 'storage:personal-documents' && c.op === 'upload')!;
    expect((upload.values as { path: string }).path).toMatch(/^u1\//);
    expect(calls.find((c) => c.table === 'personal_documents' && c.op === 'insert')!.values).toMatchObject({ title: 'Passport', category: 'identity', mime_type: 'application/pdf', size_bytes: 1000 });
  });

  it('takes the file back out when recording it fails', async () => {
    const { client, calls } = fakeSupabase({ 'personal_documents.insert': [{ error: { code: '23514', message: 'limit' } }] });
    await expect(uploadPersonalDocument(client, 'u1', 'Passport', 'identity', FILE, new ArrayBuffer(8))).rejects.toMatchObject({ code: '23514' });
    expect(calls.some((c) => c.table === 'storage:personal-documents' && c.op === 'remove')).toBe(true);
  });

  it('deletes the record, then the file, and refuses a missing record', async () => {
    const ok = fakeSupabase({ 'personal_documents.delete': [{ data: [{ id: 'd1' }] }] });
    await deletePersonalDocument(ok.client, DOC);
    expect(ok.calls.map((c) => `${c.table}.${c.op}`)).toEqual(['personal_documents.delete', 'storage:personal-documents.remove']);
    const missing = fakeSupabase({ 'personal_documents.delete': [{ data: [] }] });
    await expect(deletePersonalDocument(missing.client, DOC)).rejects.toThrow('not found');
    expect(missing.calls.some((c) => c.op === 'remove')).toBe(false);
  });

  it('opens a file through a short-lived link', async () => {
    const { client } = fakeSupabase({ 'storage.signedUrl': [{ data: { signedUrl: 'https://x.invalid/s' } }] });
    await expect(getPersonalDocumentLink(client, DOC.storagePath)).resolves.toBe('https://x.invalid/s');
  });

  it('recognises the file name, without the time and random prefix', () => {
    expect(fileNameOf('u1/1717000000000-abc12345-passport.pdf')).toBe('passport.pdf');
  });

  it('copies a document into a trip through the normal trip upload', async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as unknown as typeof fetch;
    try {
      const { client, calls } = fakeSupabase({
        'storage.signedUrl': [{ data: { signedUrl: 'https://x.invalid/s' } }],
        'documents.insert': [{ data: { id: 'c1', title: 'Passport', mime_type: 'application/pdf', size_bytes: 1000, created_at: ROW.created_at, uploaded_by: 'u1', storage_path: 't1/x', shared: false } }],
      });
      const copy = await addPersonalDocumentToTrip(client, DOC, 't1');
      expect(copy.shared).toBe(false);
      expect(calls.find((c) => c.table === 'documents' && c.op === 'insert')!.values).toMatchObject({ trip_id: 't1', title: 'Passport' });
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('does not add a copy when the file cannot be read', async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 }) as unknown as typeof fetch;
    try {
      const { client, calls } = fakeSupabase({ 'storage.signedUrl': [{ data: { signedUrl: 'https://x.invalid/s' } }] });
      await expect(addPersonalDocumentToTrip(client, DOC, 't1')).rejects.toThrow("Couldn't read");
      expect(calls.some((c) => c.table === 'documents')).toBe(false);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('removes every general file for account deletion', async () => {
    const { client, calls } = fakeSupabase({ 'personal_documents.select': [{ data: [{ storage_path: 'u1/a.pdf' }, { storage_path: 'u1/b.pdf' }] }] });
    await removeAllPersonalFiles(client);
    expect(calls.find((c) => c.op === 'remove')!.values).toEqual(['u1/a.pdf', 'u1/b.pdf']);
  });
});

const baseGeneral = (o: Partial<GeneralDocsProps> = {}): GeneralDocsProps => ({
    documents: [{ id: 'd1', title: 'Passport', category: 'identity', details: 'PDF · 1 KB · Jun 10' }],
    pending: null, picking: false, uploading: false, busyIds: new Set(), notice: null, errorMessage: null, trips: [],
    onPick: jest.fn(), onPendingTitleChange: jest.fn(), onPendingCategoryChange: jest.fn(), onUpload: jest.fn(), onCancelUpload: jest.fn(),
    onOpen: jest.fn(), onDelete: jest.fn(), onAddToTrip: jest.fn(), ...o,
  });

describe('My documents screen: general documents', () => {
  const trips = [{ tripId: 't1', destination: 'Goa', dates: 'Jun 1 – Jun 5', done: 1, total: 5, files: 0 }];
  const general = (o: Partial<GeneralDocsProps> = {}): GeneralDocsProps => ({
    documents: [{ id: 'd1', title: 'Passport', category: 'identity', details: 'PDF · 1 KB · Jun 10' }],
    pending: null, picking: false, uploading: false, busyIds: new Set(), notice: null, errorMessage: null,
    trips: trips.map((t) => ({ tripId: t.tripId, destination: t.destination, dates: t.dates })),
    onPick: jest.fn(), onPendingTitleChange: jest.fn(), onPendingCategoryChange: jest.fn(), onUpload: jest.fn(), onCancelUpload: jest.fn(),
    onOpen: jest.fn(), onDelete: jest.fn(), onAddToTrip: jest.fn(), ...o,
  });

  it('shows general documents first and the trips on the other tab', async () => {
    await renderScreen(<MyDocumentsScreen trips={trips} onOpenTrip={jest.fn()} general={general()} onBack={jest.fn()} />);
    expect(screen.getByTestId('general-item-d1')).toBeTruthy();
    expect(screen.queryByTestId('my-documents-trip-t1')).toBeNull();
    await press('filter-trips');
    expect(screen.getByTestId('my-documents-trip-t1')).toBeTruthy();
    expect(screen.queryByTestId('general-documents')).toBeNull();
  });

  it('opens a document, and deletes only after a second tap', async () => {
    const g = general();
    await renderScreen(<MyDocumentsScreen trips={trips} onOpenTrip={jest.fn()} general={g} onBack={jest.fn()} />);
    await press('general-item-d1');
    expect(g.onOpen).toHaveBeenCalledWith('d1');
    await press('general-delete-d1');
    expect(g.onDelete).not.toHaveBeenCalled();
    await press('general-delete-d1');
    expect(g.onDelete).toHaveBeenCalledWith('d1');
  });

  it('offers the trips when adding to a trip, and passes the choice on', async () => {
    const g = general();
    await renderScreen(<MyDocumentsScreen trips={trips} onOpenTrip={jest.fn()} general={g} onBack={jest.fn()} />);
    await press('general-add-d1');
    await press('general-to-d1-t1');
    expect(g.onAddToTrip).toHaveBeenCalledWith('d1', 't1');
    expect(screen.queryByTestId('general-trips-d1')).toBeNull();
  });

  it('shows the picked file with its type, and an empty state', async () => {
    const g = general({ documents: [], pending: { fileName: 'p.pdf', details: 'PDF · 1 KB', title: 'p', titleError: null, category: 'identity' } });
    await renderScreen(<MyDocumentsScreen trips={trips} onOpenTrip={jest.fn()} general={g} onBack={jest.fn()} />);
    await press('filter-health');
    expect(g.onPendingCategoryChange).toHaveBeenCalledWith('health');
    await press('general-upload');
    expect(g.onUpload).toHaveBeenCalled();
    expect(screen.getByTestId('general-empty')).toBeTruthy();
  });

  it('stops adding at the limit', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `d${i}`, title: `Doc ${i}`, category: 'other' as const, details: 'PDF · 1 KB' }));
    await renderScreen(<MyDocumentsScreen trips={trips} onOpenTrip={jest.fn()} general={general({ documents: many })} onBack={jest.fn()} />);
    expect(screen.getByText(/the most you can keep/)).toBeTruthy();
  });
});

describe('health documents', () => {
  const docs: PersonalDocument[] = [DOC, { ...DOC, id: 'h1', title: 'Prescription', category: 'health', storagePath: 'u1/9-x-rx.pdf' }];

  it('picks out the health ones for the emergency card', () => {
    expect(healthDocuments(docs).map((d) => d.id)).toEqual(['h1']);
    expect(summariseHealth(docs)).toEqual([{ id: 'h1', title: 'Prescription', mimeType: 'application/pdf', storagePath: 'u1/9-x-rx.pdf' }]);
  });

  it('reads and records the notice', async () => {
    const yes = fakeSupabase({ 'profiles.select': [{ data: { health_notice_accepted_at: '2026-12-10T00:00:00Z' } }] });
    await expect(fetchHealthNoticeAccepted(yes.client, 'u1')).resolves.toBe(true);
    const no = fakeSupabase({ 'profiles.select': [{ data: { health_notice_accepted_at: null } }] });
    await expect(fetchHealthNoticeAccepted(no.client, 'u1')).resolves.toBe(false);
    const rec = fakeSupabase({});
    await acceptHealthNotice(rec.client);
    expect(rec.calls[0]).toMatchObject({ table: 'rpc', op: 'accept_health_notice' });
  });

  const healthPending = { fileName: 'rx.pdf', details: 'PDF · 1 KB', title: 'rx', titleError: null, category: 'health' as const };
  it('asks for the notice before a first health upload', async () => {
    const g = { ...baseGeneral(), pending: healthPending, healthNoticeAccepted: false, onAcceptHealthNotice: jest.fn() };
    await renderScreen(<MyDocumentsScreen trips={[]} onOpenTrip={jest.fn()} general={g} onBack={jest.fn()} />);
    expect(screen.queryByTestId('general-upload')).toBeNull();
    await press('general-health-accept');
    expect(g.onAcceptHealthNotice).toHaveBeenCalled();
  });

  it('lets a health upload through once the notice is accepted', async () => {
    await renderScreen(<MyDocumentsScreen trips={[]} onOpenTrip={jest.fn()} general={{ ...baseGeneral(), pending: healthPending, healthNoticeAccepted: true }} onBack={jest.fn()} />);
    expect(screen.getByTestId('general-upload')).toBeTruthy();
    expect(screen.queryByTestId('general-health-notice')).toBeNull();
  });

  it('only asks about health uploads', async () => {
    const pending = { fileName: 'p.pdf', details: 'PDF · 1 KB', title: 'p', titleError: null, category: 'identity' as const };
    await renderScreen(<MyDocumentsScreen trips={[]} onOpenTrip={jest.fn()} general={{ ...baseGeneral(), pending, healthNoticeAccepted: false }} onBack={jest.fn()} />);
    expect(screen.getByTestId('general-upload')).toBeTruthy();
  });

  it('offers saving on the phone, and shows what is saved', async () => {
    const onToggle = jest.fn();
    await renderScreen(<MyDocumentsScreen trips={[]} onOpenTrip={jest.fn()} general={{ ...baseGeneral(), offline: { savedIds: new Set(['d1']), onToggle } }} onBack={jest.fn()} />);
    expect(screen.getByTestId('general-offline-d1')).toHaveTextContent(/Remove from phone/);
    expect(screen.getByTestId('general-item-d1')).toHaveTextContent(/Saved on phone/);
    await press('general-offline-d1');
    expect(onToggle).toHaveBeenCalledWith('d1');
  });

  it('lists health documents on the emergency card behind the medical tap, with their saved state', async () => {
    const onOpenHealth = jest.fn();
    await renderScreen(
      <EmergencyCardScreen
        name="Asha" info={null} country={null} onCountryChange={jest.fn()} errorMessage={null} onCall={jest.fn()} onEdit={jest.fn()} onBack={jest.fn()}
        health={[{ id: 'h1', title: 'Prescription', mimeType: 'application/pdf', storagePath: 'u1/x' }, { id: 'h2', title: 'Letter', mimeType: 'application/pdf', storagePath: 'u1/y' }]}
        savedHealthIds={new Set(['h1'])} onOpenHealth={onOpenHealth}
      />,
    );
    expect(screen.queryByTestId('emergency-card-health-h1')).toBeNull();
    await press('emergency-card-medical-show');
    expect(screen.getByTestId('emergency-card-health-h1')).toHaveTextContent(/Saved on phone/);
    expect(screen.getByTestId('emergency-card-health-h2')).toHaveTextContent(/Needs signal/);
    await press('emergency-card-health-h2');
    expect(onOpenHealth).toHaveBeenCalledWith('h2');
  });
});
