import { Asset, requestPermissionsAsync } from 'expo-media-library';

/** Fallback for environments that don't pick the .native / .web platform files. */
function normalizeLocalUri(uri: string): string {
  const value = String(uri ?? '').trim();
  if (!value) {
    throw new Error('No image URI to save');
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

export async function saveImageToLibrary(uri: string): Promise<boolean> {
  const permission = await requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) {
    return false;
  }

  const localUri = normalizeLocalUri(uri);
  await Asset.create(localUri);
  return true;
}
