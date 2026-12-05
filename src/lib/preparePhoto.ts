import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Edge length of a stored profile photo, in pixels. */
export const PHOTO_SIZE = 512;

export type PreparedPhoto = { uri: string; body: ArrayBuffer };

/**
 * Turns a chosen picture into what gets uploaded: the middle square, at most 512 px, re-saved as JPEG.
 * Re-saving also leaves behind the original's metadata, including where a photo was taken, which
 * fellow travellers must not receive.
 */
export async function preparePhoto(uri: string): Promise<PreparedPhoto> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(original.width, original.height);
  const size = Math.min(side, PHOTO_SIZE);
  const square = await ImageManipulator.manipulate(uri)
    .crop({ originX: Math.floor((original.width - side) / 2), originY: Math.floor((original.height - side) / 2), width: side, height: side })
    .resize({ width: size, height: size })
    .renderAsync();
  const saved = await square.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, body: await (await fetch(saved.uri)).arrayBuffer() };
}
