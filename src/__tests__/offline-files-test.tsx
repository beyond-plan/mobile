import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { sampleReadiness } from '@/__fixtures__/readiness';
import { clearOfflineFiles, listSavedFiles, openSavedFile, removeSavedFile, saveFileOffline } from '@/lib/offlineFiles';

const mockFiles = new Map<string, boolean>();
const mockDeleted: string[] = [];
const mockDownloaded: string[] = [];
const mockShared: unknown[] = [];

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockFiles.get(this.uri) ?? false;
    }
    delete() {
      mockFiles.delete(this.uri);
      mockDeleted.push(this.uri);
    }
    static downloadFileAsync = async (url: string, target: File) => {
      mockDownloaded.push(url);
      if (url.includes('fail')) throw new Error('offline');
      mockFiles.set(target.uri, true);
      return target;
    };
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    exists = true;
    create() {}
    delete() {
      mockDeleted.push(this.uri);
    }
  }
  return { File, Directory, Paths: { document: { uri: 'file:///docs' } } };
});
jest.mock('expo-sharing', () => ({ shareAsync: async (...args: unknown[]) => void mockShared.push(args) }));

const DOC = { id: 'd1', mimeType: 'application/pdf' };

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFiles.clear();
  mockDeleted.length = 0;
  mockDownloaded.length = 0;
  mockShared.length = 0;
});

describe('files saved on the phone', () => {
  it('downloads a file, remembers it per person, and opens it', async () => {
    const files = await saveFileOffline('user-1', DOC, 'https://signed.example/a', 5000);
    expect(files.d1).toMatchObject({ docId: 'd1', mimeType: 'application/pdf', savedAt: 5000, uri: 'file:///docs/offline/user-1/d1.pdf' });
    expect(await listSavedFiles('user-1')).toEqual(files);
    expect(await listSavedFiles('user-2')).toEqual({});
    await openSavedFile(files.d1);
    expect(mockShared).toEqual([['file:///docs/offline/user-1/d1.pdf', { mimeType: 'application/pdf' }]]);
  });

  it('keeps nothing half-saved when the download fails', async () => {
    await expect(saveFileOffline('user-1', DOC, 'https://signed.example/fail')).rejects.toThrow('offline');
    expect(await listSavedFiles('user-1')).toEqual({});
  });

  it('removes a saved file and its entry', async () => {
    await saveFileOffline('user-1', DOC, 'https://signed.example/a');
    expect(await removeSavedFile('user-1', 'd1')).toEqual({});
    expect(mockDeleted).toContain('file:///docs/offline/user-1/d1.pdf');
    expect(await removeSavedFile('user-1', 'unknown')).toEqual({});
  });

  it('clears every saved file and index', async () => {
    await saveFileOffline('user-1', DOC, 'https://signed.example/a');
    await saveFileOffline('user-2', { id: 'd2', mimeType: 'image/jpeg' }, 'https://signed.example/b');
    await clearOfflineFiles();
    expect(await listSavedFiles('user-1')).toEqual({});
    expect(await listSavedFiles('user-2')).toEqual({});
    expect(mockDeleted).toContain('file:///docs/offline');
  });
});

describe('Documents screen, save on phone', () => {
  const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  const props = (offline: { savedIds: ReadonlySet<string>; onToggle: (id: string) => void } | undefined) => ({
    destination: 'Switzerland',
    readiness: sampleReadiness('Switzerland'),
    readyBusyKeys: new Set<string>(),
    onToggleReady: jest.fn(),
    onOpenSource: jest.fn(),
    onToggleShare: jest.fn(),
    documents: [{ id: 'mine', title: 'Passport scan', details: 'PDF · 1.2 MB · Jun 1', canDelete: false, shared: false, canShare: false }],
    pending: null,
    picking: false,
    uploading: false,
    busyIds: new Set<string>(),
    errorMessage: null,
    onPick: jest.fn(),
    onPendingTitleChange: jest.fn(),
    onUpload: jest.fn(),
    onCancelUpload: jest.fn(),
    onOpen: jest.fn(),
    onDelete: jest.fn(),
    onBack: jest.fn(),
    initialTab: 'files' as const,
    offline,
  });

  it('offers to save, and to remove once saved', async () => {
    const onToggle = jest.fn();
    const view = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <DocumentsScreen {...props({ savedIds: new Set(), onToggle })} />
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Save on phone')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('documents-offline-mine'));
    expect(onToggle).toHaveBeenCalledWith('mine');
    await view.rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <DocumentsScreen {...props({ savedIds: new Set(['mine']), onToggle })} />
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Remove from phone')).toBeTruthy();
    expect(screen.getByText(/Saved on phone/)).toBeTruthy();
  });

  it('hides the option where saving files is not possible', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <DocumentsScreen {...props(undefined)} />
      </SafeAreaProvider>,
    );
    expect(screen.queryByTestId('documents-offline-mine')).toBeNull();
  });
});
