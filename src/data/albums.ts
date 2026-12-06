import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type Album = { id: string; title: string; url: string; host: string; addedBy: string | null; createdAt: string };
export type AlbumsData = { trip: { id: string; destination: string; ownerId: string }; albums: Album[] };

/** Photo services people commonly share albums from. Anything else is refused, so a link can't point somewhere unexpected. */
const ALBUM_HOSTS: readonly { match: RegExp; name: string }[] = [
  { match: /^photos\.app\.goo\.gl$/, name: 'Google Photos' },
  { match: /^photos\.google\.com$/, name: 'Google Photos' },
  { match: /^(www\.)?icloud\.com$/, name: 'iCloud' },
  { match: /^share\.icloud\.com$/, name: 'iCloud' },
  { match: /^(www\.)?dropbox\.com$/, name: 'Dropbox' },
  { match: /^(onedrive\.live\.com|1drv\.ms)$/, name: 'OneDrive' },
  { match: /^(drive|docs)\.google\.com$/, name: 'Google Drive' },
  { match: /^(www\.)?amazon\.[a-z.]+$/, name: 'Amazon Photos' },
  { match: /^(www\.)?flickr\.com$/, name: 'Flickr' },
  { match: /^(www\.)?(imgur\.com|smugmug\.com)$/, name: 'Photo album' },
];

/** The service name for a link, or null when it isn't a supported https album link. */
export function albumProvider(rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (url.length > 500 || /\s/.test(url)) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  return ALBUM_HOSTS.find((h) => h.match.test(parsed.hostname.toLowerCase()))?.name ?? null;
}

export function validateAlbumUrl(rawUrl: string): string | null {
  if (!rawUrl.trim()) return 'Paste the album link.';
  return albumProvider(rawUrl) ? null : 'Use a shared album link from Google Photos, iCloud, Dropbox, OneDrive or Google Drive.';
}

export function validateAlbumTitle(title: string): string | null {
  if (!title.trim()) return 'Enter a name for this album.';
  return title.trim().length > 60 ? 'Use 60 characters or fewer.' : null;
}

type AlbumRow = Database['public']['Tables']['trip_albums']['Row'];

function toAlbum(row: AlbumRow): Album {
  return { id: row.id, title: row.title, url: row.url, host: albumProvider(row.url) ?? 'Link', addedBy: row.added_by, createdAt: row.created_at };
}

/** Newest first. */
export async function fetchAlbumsData(supabase: SupabaseClient<Database>, tripId: string): Promise<AlbumsData> {
  const [tripResult, albumsResult] = await Promise.all([
    supabase.from('trips').select('id, destination, owner_id').eq('id', tripId).single(),
    supabase.from('trip_albums').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
  ]);
  if (tripResult.error) throw tripResult.error;
  if (albumsResult.error) throw albumsResult.error;
  const t = tripResult.data;
  return { trip: { id: t.id, destination: t.destination, ownerId: t.owner_id }, albums: (albumsResult.data ?? []).map(toAlbum) };
}

export async function addAlbum(supabase: SupabaseClient<Database>, tripId: string, title: string, url: string): Promise<Album> {
  const { data, error } = await supabase
    .from('trip_albums')
    .insert({ trip_id: tripId, title: title.trim(), url: url.trim() })
    .select('*')
    .single();
  if (error) throw error;
  return toAlbum(data);
}

export async function deleteAlbum(supabase: SupabaseClient<Database>, albumId: string): Promise<void> {
  const { error } = await supabase.from('trip_albums').delete().eq('id', albumId);
  if (error) throw error;
}
