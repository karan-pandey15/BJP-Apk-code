/**
 * Shared fallback (used if platform files are not resolved).
 * Keep free of expo-media-library so web never loads ExpoMediaLibraryNext.
 */

export async function saveVideoToLibrary(_uri: string, _fileName?: string): Promise<boolean> {
  return false;
}

export async function persistVideoCopy(uri: string, _namePrefix = 'bjp-video'): Promise<string> {
  return uri;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
