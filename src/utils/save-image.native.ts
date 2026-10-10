import { Asset, requestPermissionsAsync } from 'expo-media-library';

import { normalizeLocalUri } from '@/utils/persist-captured-image';

/**
 * Saves a local image into the device photo gallery (Android / iOS).
 * Uses Expo SDK 57 MediaLibrary next API (`Asset.create`).
 */
export async function saveImageToLibrary(uri: string): Promise<boolean> {
  // writeOnly=true → “Add photos” permission (enough to save; avoids full-library read on modern OS)
  const permission = await requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) {
    return false;
  }

  const localUri = normalizeLocalUri(uri);
  await Asset.create(localUri);
  return true;
}
