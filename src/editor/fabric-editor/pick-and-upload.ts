import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Alert } from 'react-native';

import {
  uploadTemplateImage,
  type TemplateUploadResult,
} from '@/api/template-media';
import { showAppNotice } from '@/context/ErrorNoticeContext';
import { parseRemoveBgError, removeBackground } from '@/editor/removeBackground';

export type PickAndUploadOptions = {
  onProgress?: (pct: number) => void;
  onRemovingBackground?: () => void;
  onRemovingBackgroundEnd?: () => void;
  allowsEditing?: boolean;
  quality?: number;
  /** When true (default), raster images are sent through remove.bg before upload. */
  removeBackground?: boolean;
};

function isSvgAsset(asset: ImagePickerAsset) {
  const mime = (asset.mimeType || '').toLowerCase();
  const name = (asset.fileName || '').toLowerCase();
  return mime.includes('svg') || name.endsWith('.svg');
}

/**
 * Pick an image from the library and upload it to /templates/upload.
 * Returns only HTTPS Cloudinary metadata — never local/blob URIs.
 */
export async function pickAndUploadTemplateImage(
  options: PickAndUploadOptions = {},
): Promise<TemplateUploadResult | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Permission needed', 'Allow photo library access to upload media.');
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options.allowsEditing ?? false,
    quality: options.quality ?? 0.92,
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const mime = (asset.mimeType || '').toLowerCase();
  const name = (asset.fileName || '').toLowerCase();
  const okType =
    mime.includes('jpeg') ||
    mime.includes('jpg') ||
    mime.includes('png') ||
    mime.includes('svg') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.svg') ||
    !mime; // some platforms omit mimeType

  if (!okType) {
    Alert.alert('Unsupported file', 'Please upload a PNG, JPG, or SVG image.');
    return null;
  }

  let uploadAsset = asset;
  const shouldRemoveBg = options.removeBackground !== false && !isSvgAsset(asset);

  if (shouldRemoveBg) {
    options.onRemovingBackground?.();
    try {
      const cutout = await removeBackground(asset.uri);
      uploadAsset = {
        ...asset,
        uri: cutout.uri,
        fileName: `cutout-${Date.now()}.png`,
        mimeType: 'image/png',
        width: cutout.width ?? asset.width,
        height: cutout.height ?? asset.height,
      };
    } catch (error) {
      const parsed = parseRemoveBgError(error);
      showAppNotice({
        title: parsed.title,
        message: parsed.message,
        tip: parsed.tip,
        fallbackNote: parsed.fallbackNote,
        confirmText: 'Continue with Photo',
      });
      uploadAsset = asset;
    } finally {
      options.onRemovingBackgroundEnd?.();
    }
  }

  options.onProgress?.(0);
  return uploadTemplateImage(uploadAsset, options.onProgress);
}
