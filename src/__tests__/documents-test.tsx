import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  buildStoragePath,
  deleteDocument,
  describeFile,
  getDocumentLink,
  titleFromFileName,
  uploadDocument,
  validateDocumentTitle,
  validatePickedFile,
} from '@/data/documents';
import { DocumentsScreen, type DocumentsScreenProps } from '@/features/documents/DocumentsScreen';
import { sampleReadiness } from '@/__fixtures__/readiness';
import { fakeSupabase } from '@/test-support/fakeSupabase';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const FILE = { name: 'Passport scan.pdf', mimeType: 'application/pdf', sizeBytes: 250_000 };
const DOC_ROW = {
  id: 'd1',
  trip_id: 'trip-1',
  title: 'Passport scan',
  created_at: '2026-06-01T10:00:00Z',
  storage_path: 'trip-1/1-abc-Passport-scan.pdf',
  shared: false,
  mime_type: 'application/pdf',
  size_bytes: 250_000,
  uploaded_by: 'user-1',
};

describe('document helpers', () => {
  it('accepts PDFs and photos up to 10 MB only', () => {
    expect(validatePickedFile(FILE)).toBeNull();
    expect(validatePickedFile({ ...FILE, mimeType: 'image/heic' })).toBeNull();
    expect(validatePickedFile({ ...FILE, mimeType: 'application/zip' })).toBe('Choose a PDF or a photo (JPEG, PNG, HEIC or WebP).');
    expect(validatePickedFile({ ...FILE, mimeType: null })).toBe('Choose a PDF or a photo (JPEG, PNG, HEIC or WebP).');
    expect(validatePickedFile({ ...FILE, sizeBytes: 0 })).toBe('That file looks empty.');
    expect(validatePickedFile({ ...FILE, sizeBytes: 10 * 1024 * 1024 + 1 })).toBe('Choose a file up to 10 MB.');
  });

  it('names a document after its file, and requires a name', () => {
    expect(titleFromFileName('Passport scan.pdf')).toBe('Passport scan');
    expect(titleFromFileName('.hidden')).toBe('.hidden');
    expect(validateDocumentTitle(' ')).toBe('Enter a name for this document.');
    expect(validateDocumentTitle('Visa')).toBeNull();
  });

  it('stores files under the trip id with a safe, unique name', () => {
    expect(buildStoragePath('trip-1', 'My ticket (1).pdf', 1700, 'xyz')).toBe('trip-1/1700-xyz-My-ticket-1-.pdf');
    expect(buildStoragePath('trip-1', '***', 1700, 'xyz')).toBe('trip-1/1700-xyz-file');
  });

  it('describes type and size', () => {
    expect(describeFile('application/pdf', 1_258_291)).toBe('PDF · 1.2 MB');
    expect(describeFile('image/jpeg', 300)).toBe('Photo · 1 KB');
  });
});

describe('document storage', () => {
  it('uploads the file into the trip folder, then records it', async () => {
    const { client, calls } = fakeSupabase({ 'storage.upload': [{}], 'documents.insert': [{ data: DOC_ROW }] });
    const doc = await uploadDocument(client, 'trip-1', '  Passport scan ', FILE, new ArrayBuffer(8));
    expect(calls[0]).toMatchObject({ table: 'storage:trip-documents', op: 'upload' });
    const { path, options } = calls[0].values as { path: string; options: unknown };
    expect(path).toMatch(/^trip-1\/\d+-[a-z0-9]+-Passport-scan\.pdf$/);
    expect(options).toEqual({ contentType: 'application/pdf', upsert: false });
    expect(calls[1].values).toEqual({ trip_id: 'trip-1', title: 'Passport scan', storage_path: path, mime_type: 'application/pdf', size_bytes: 250_000 });
    expect(doc).toMatchObject({ id: 'd1', title: 'Passport scan', uploadedBy: 'user-1' });
  });

  it('removes the uploaded file again if recording it fails', async () => {
    const { client, calls } = fakeSupabase({ 'storage.upload': [{}], 'documents.insert': [{ error: { message: 'denied' } }], 'storage.remove': [{}] });
    await expect(uploadDocument(client, 'trip-1', 'Passport', FILE, new ArrayBuffer(8))).rejects.toEqual({ message: 'denied' });
    const uploadedPath = (calls[0].values as { path: string }).path;
    expect(calls[2]).toMatchObject({ op: 'remove', values: [uploadedPath] });
  });

  it('doesn’t record anything when the upload itself fails', async () => {
    const { client, calls } = fakeSupabase({ 'storage.upload': [{ error: { message: 'too large' } }] });
    await expect(uploadDocument(client, 'trip-1', 'Passport', FILE, new ArrayBuffer(8))).rejects.toEqual({ message: 'too large' });
    expect(calls).toHaveLength(1);
  });

  it('deletes the record, then the file; refuses when no row was deleted (not the uploader)', async () => {
    const ok = fakeSupabase({ 'documents.delete': [{ data: [{ id: 'd1' }] }], 'storage.remove': [{}] });
    await deleteDocument(ok.client, { id: 'd1', storagePath: DOC_ROW.storage_path });
    expect(ok.calls.map((c) => `${c.table}.${c.op}`)).toEqual(['documents.delete', 'storage:trip-documents.remove']);

    const denied = fakeSupabase({ 'documents.delete': [{ data: [] }] });
    await expect(deleteDocument(denied.client, { id: 'd1', storagePath: 'x' })).rejects.toThrow('not found or not removable');
    expect(denied.calls).toHaveLength(1);
  });

  it('opens files through a one-minute signed link', async () => {
    const { client, calls } = fakeSupabase({ 'storage.signedUrl': [{ data: { signedUrl: 'https://signed.example/x' } }] });
    await expect(getDocumentLink(client, DOC_ROW.storage_path)).resolves.toBe('https://signed.example/x');
    expect(calls[0].values).toEqual({ path: DOC_ROW.storage_path, expiresIn: 60 });
  });
});

describe('DocumentsScreen', () => {
  function baseProps(overrides: Partial<DocumentsScreenProps> = {}): DocumentsScreenProps {
    return {
      destination: 'Switzerland',
      readiness: sampleReadiness('Switzerland'),
      readyBusyKeys: new Set(),
      onToggleReady: jest.fn(),
      onOpenSource: jest.fn(),
      onToggleShare: jest.fn(),
      documents: [
        { id: 'mine', title: 'Passport scan', details: 'PDF · 1.2 MB · Jun 1', canDelete: true, shared: false, canShare: true },
        { id: 'theirs', title: 'Hotel booking', details: 'Photo · 300 KB · Jun 2', canDelete: false, shared: true, canShare: false },
      ],
      pending: null,
      picking: false,
      uploading: false,
      busyIds: new Set(),
      errorMessage: null,
      onPick: jest.fn(),
      onPendingTitleChange: jest.fn(),
      onUpload: jest.fn(),
      onCancelUpload: jest.fn(),
      onOpen: jest.fn(),
      onDelete: jest.fn(),
      onBack: jest.fn(),
      ...overrides,
    };
  }

  it('lists documents, opens one on tap, and offers delete only to the uploader', async () => {
    const onOpen = jest.fn();
    await renderScreen(<DocumentsScreen {...baseProps({ initialTab: 'files', onOpen })} />);
    expect(screen.getByText('PDF · 1.2 MB · Jun 1 · Only you')).toBeTruthy();
    expect(screen.getByText('Photo · 300 KB · Jun 2 · Shared with the trip')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('documents-item-theirs'));
    expect(onOpen).toHaveBeenCalledWith('theirs');
    expect(screen.getByTestId('documents-delete-mine')).toBeTruthy();
    expect(screen.queryByTestId('documents-delete-theirs')).toBeNull();
  });

  it('deletes only on a second tap', async () => {
    const onDelete = jest.fn();
    await renderScreen(<DocumentsScreen {...baseProps({ initialTab: 'files', onDelete })} />);
    await fireEvent.press(screen.getByTestId('documents-delete-mine'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('documents-delete-mine'));
    expect(onDelete).toHaveBeenCalledWith('mine');
  });

  it('picks a file, then names and uploads it', async () => {
    const onPick = jest.fn();
    const { rerender } = await renderScreen(<DocumentsScreen {...baseProps({ initialTab: 'files', documents: [], onPick })} />);
    expect(screen.getByText('No files yet.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('documents-pick'));
    expect(onPick).toHaveBeenCalledTimes(1);

    const onUpload = jest.fn();
    const onCancelUpload = jest.fn();
    await rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <DocumentsScreen
          {...baseProps({
            initialTab: 'files',
            documents: [],
            pending: { fileName: 'Passport scan.pdf', details: 'PDF · 245 KB', title: 'Passport scan', titleError: 'Enter a name for this document.' },
            onUpload,
            onCancelUpload,
          })}
        />
      </SafeAreaProvider>,
    );
    expect(screen.queryByTestId('documents-pick')).toBeNull();
    expect(screen.getByText('Passport scan.pdf · PDF · 245 KB')).toBeTruthy();
    expect(screen.getByText('Enter a name for this document.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('documents-upload'));
    expect(onUpload).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('documents-upload-cancel'));
    expect(onCancelUpload).toHaveBeenCalledTimes(1);
  });
});
