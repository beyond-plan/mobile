/**
 * Documents saved on this phone so they open with no signal (tickets, visas). Only files the person chooses,
 * kept in the app's own storage (other apps can't browse it), and removed on sign-out and account deletion.
 * Not available on the web build. The index of what is saved lives in AsyncStorage, next to the files.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type SavedFile = { docId: string; mimeType: string; savedAt: number; uri: string };
export type SavedFiles = Record<string, SavedFile>;

const indexKey = (userId: string) => `tomo.offlinefiles.v1:${userId}`;
const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/webp': 'webp',
};

/** False on the web, where there is no phone storage to keep files in. */
export const offlineFilesSupported = Platform.OS !== 'web';

const folder = (userId: string) => new Directory(Paths.document, 'offline', userId);

export async function listSavedFiles(userId: string): Promise<SavedFiles> {
  try {
    const raw = await AsyncStorage.getItem(indexKey(userId));
    return raw ? (JSON.parse(raw) as SavedFiles) : {};
  } catch {
    return {};
  }
}

async function writeIndex(userId: string, files: SavedFiles) {
  await AsyncStorage.setItem(indexKey(userId), JSON.stringify(files));
}

/** Downloads the file from a short-lived link and remembers it. Throws if anything fails; nothing half-saved is kept. */
export async function saveFileOffline(userId: string, doc: { id: string; mimeType: string }, url: string, now: number = Date.now()): Promise<SavedFiles> {
  const dir = folder(userId);
  dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, `${doc.id}.${EXTENSIONS[doc.mimeType] ?? 'bin'}`);
  try {
    if (target.exists) target.delete();
    const file = await File.downloadFileAsync(url, target);
    const files = { ...(await listSavedFiles(userId)), [doc.id]: { docId: doc.id, mimeType: doc.mimeType, savedAt: now, uri: file.uri } };
    await writeIndex(userId, files);
    return files;
  } catch (error) {
    try {
      if (target.exists) target.delete();
    } catch {
      // Nothing more to clean up.
    }
    throw error;
  }
}

export async function removeSavedFile(userId: string, docId: string): Promise<SavedFiles> {
  const files = await listSavedFiles(userId);
  const saved = files[docId];
  if (saved) {
    try {
      const file = new File(saved.uri);
      if (file.exists) file.delete();
    } catch (error) {
      console.warn("Couldn't remove a saved file:", error);
    }
    delete files[docId];
    await writeIndex(userId, files);
  }
  return files;
}

/** Opens a saved file in whichever app the person picks (a PDF viewer, Photos). */
export async function openSavedFile(saved: SavedFile): Promise<void> {
  await Sharing.shareAsync(saved.uri, { mimeType: saved.mimeType });
}

/** Removes every saved file and the index, for everyone who used this phone. */
export async function clearOfflineFiles(): Promise<void> {
  try {
    const root = new Directory(Paths.document, 'offline');
    if (root.exists) root.delete();
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('tomo.offlinefiles.v1:'));
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  } catch (error) {
    console.warn("Couldn't clear the saved files:", error);
  }
}
