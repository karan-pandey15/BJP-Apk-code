import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

/** Ensure view-shot / temp paths have a usable file:// scheme. */
export function normalizeLocalUri(uri: string): string {
  const value = String(uri ?? '').trim();
  if (!value) {
    throw new Error('No image URI');
  }
  if (
    value.startsWith('file://') ||
    value.startsWith('content://') ||
    value.startsWith('ph://') ||
    value.startsWith('assets-library://') ||
    value.startsWith('data:')
  ) {
    return value;
  }
  if (value.startsWith('/')) {
    return `file://${value}`;
  }
  return value;
}

/**
 * Copies a captured PNG into app cache with a stable name.
 * Helps gallery/WhatsApp read a real PNG file (not a fleeting tmp path).
 */
export async function persistCapturedPng(uri: string, namePrefix = 'bjp-post'): Promise<string> {
  if (Platform.OS === 'web') {
    return uri;
  }

  const sourceUri = normalizeLocalUri(uri);
  if (sourceUri.startsWith('data:')) {
    return sourceUri;
  }

  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    return sourceUri;
  }

  const destination = `${cacheDir}${namePrefix}-${Date.now()}.png`;
  try {
    await FileSystem.copyAsync({ from: sourceUri, to: destination });
    return destination;
  } catch {
    return sourceUri;
  }
}
