import * as FileSystem from 'expo-file-system/legacy';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';

import { normalizeLocalUri } from '@/utils/persist-captured-image';

/**
 * Saves a local video into the device gallery at original / exported quality.
 */
export async function saveVideoToLibrary(uri: string, _fileName?: string): Promise<boolean> {
  const permission = await requestPermissionsAsync(true, ['video', 'photo']);
  if (!permission.granted) {
    return false;
  }

  const localUri = normalizeLocalUri(uri);
  await Asset.create(localUri);
  return true;
}

/**
 * Copies a video into app cache without re-encoding — preserves HD quality.
 */
export async function persistVideoCopy(uri: string, namePrefix = 'bjp-video'): Promise<string> {
  if (Platform.OS === 'web') {
    return uri;
  }

  const sourceUri = normalizeLocalUri(uri);
  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    return sourceUri;
  }

  const ext = guessVideoExt(sourceUri);
  const destination = `${cacheDir}${namePrefix}-${Date.now()}.${ext}`;
  try {
    await FileSystem.copyAsync({ from: sourceUri, to: destination });
    return destination;
  } catch {
    return sourceUri;
  }
}

function guessVideoExt(uri: string): string {
  const clean = uri.split('?')[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.mov')) return 'mov';
  if (clean.endsWith('.m4v')) return 'm4v';
  if (clean.endsWith('.webm')) return 'webm';
  return 'mp4';
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
