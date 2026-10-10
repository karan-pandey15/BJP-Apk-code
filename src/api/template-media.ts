import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';

import { API_BASE_URL } from '@/api/config';
import { ApiError } from '@/api/client';
import { getAuthToken } from '@/auth/session';
import type { TemplateMediaItem } from '@/editor/fabric-editor/types';

export type TemplateUploadResult = {
  url: string;
  public_id?: string;
  _id?: string;
};

function assertHttpsUrl(url: string | undefined | null, fallbackMessage: string): string {
  const value = (url || '').trim();
  if (!value || value.startsWith('blob:') || value.startsWith('file:')) {
    throw new ApiError(fallbackMessage, 500, { url: value });
  }
  if (!/^https?:\/\//i.test(value)) {
    throw new ApiError('Upload returned a non-HTTP URL. Please try again.', 500, { url: value });
  }
  return value;
}

function parseJsonSafe(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractUploadResult(parsed: unknown): TemplateUploadResult {
  const data = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
  const nested =
    data.data && typeof data.data === 'object' ? (data.data as Record<string, unknown>) : null;

  const url = assertHttpsUrl(
    String(
      data.url ||
        data.imageUrl ||
        data.image ||
        nested?.url ||
        nested?.imageUrl ||
        '',
    ),
    'Upload did not return a public Cloudinary URL.',
  );

  return {
    url,
    public_id: String(data.public_id || data.publicId || nested?.public_id || '') || undefined,
    _id: String(data._id || data.id || data.public_id || data.publicId || nested?._id || '') || undefined,
  };
}

async function buildImageFormData(asset: ImagePickerAsset): Promise<FormData> {
  const form = new FormData();
  const name =
    asset.fileName ||
    `upload_${Date.now()}.${(asset.mimeType || 'image/jpeg').includes('png') ? 'png' : 'jpg'}`;
  const type = asset.mimeType || 'image/jpeg';

  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    const blob = await response.blob();
    const file = new File([blob], name, { type: type || blob.type || 'image/jpeg' });
    form.append('image', file);
    return form;
  }

  // Native: Android may return content:// or file:// — use ImagePicker uri as-is.
  // Do not set Content-Type manually; XHR/fetch will add multipart boundary.
  const uri =
    Platform.OS === 'android' && asset.uri && !asset.uri.includes('://')
      ? `file://${asset.uri}`
      : asset.uri;

  form.append('image', {
    uri,
    name,
    type,
  } as unknown as Blob);

  return form;
}

/** List media library items for the template editor. */
export async function listTemplateMedia(): Promise<TemplateMediaItem[]> {
  const token = await getAuthToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/templates/media`, { headers });
  const text = await response.text();
  const parsed = parseJsonSafe(text);

  if (!response.ok) {
    const message =
      typeof parsed === 'object' && parsed && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `Failed to load media (${response.status})`;
    throw new ApiError(message, response.status, parsed);
  }

  if (Array.isArray(parsed)) return parsed as TemplateMediaItem[];
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as { media?: TemplateMediaItem[]; items?: TemplateMediaItem[] };
    if (Array.isArray(obj.media)) return obj.media;
    if (Array.isArray(obj.items)) return obj.items;
  }
  return [];
}

/**
 * Upload a single image to Lotus / PracharPost.
 * Field name MUST be "image". Do not set multipart Content-Type manually.
 */
export async function uploadTemplateImage(
  asset: ImagePickerAsset,
  onProgress?: (pct: number) => void,
): Promise<TemplateUploadResult> {
  const token = await getAuthToken();
  if (!token) {
    throw new ApiError('Please login again before uploading.', 401, null);
  }

  const form = await buildImageFormData(asset);

  return new Promise<TemplateUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/templates/upload`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Accept', 'application/json');
    // Intentionally NOT setting Content-Type so boundary is generated automatically.

    xhr.upload.onprogress = (event) => {
      if (!onProgress) return;
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100))));
      } else {
        onProgress(0);
      }
    };

    xhr.onload = () => {
      const parsed = parseJsonSafe(xhr.responseText);
      if (xhr.status < 200 || xhr.status >= 300) {
        const message =
          typeof parsed === 'object' && parsed && 'message' in parsed
            ? String((parsed as { message: unknown }).message)
            : `Upload failed (${xhr.status})`;
        reject(new ApiError(message, xhr.status, parsed));
        return;
      }
      try {
        onProgress?.(100);
        resolve(extractUploadResult(parsed));
      } catch (err) {
        reject(err);
      }
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error while uploading. Check your connection.', 0, null));
    };

    xhr.onabort = () => {
      reject(new ApiError('Upload was cancelled.', 0, null));
    };

    xhr.send(form as unknown as Document);
  });
}

/** Delete a media library item. Encodes IDs that contain slashes (Cloudinary public_id). */
export async function deleteTemplateMedia(mediaId: string): Promise<void> {
  const token = await getAuthToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const encoded = encodeURIComponent(mediaId);
  const response = await fetch(`${API_BASE_URL}/templates/media/${encoded}`, {
    method: 'DELETE',
    headers,
  });
  const text = await response.text();
  const parsed = parseJsonSafe(text);
  if (!response.ok) {
    const message =
      typeof parsed === 'object' && parsed && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `Delete failed (${response.status})`;
    throw new ApiError(message, response.status, parsed);
  }
}

export function mediaItemUrl(item: TemplateMediaItem): string {
  return String(item.url || item.imageUrl || item.image || '').trim();
}

export function mediaItemId(item: TemplateMediaItem): string {
  return String(item._id || item.id || item.public_id || item.publicId || '').trim();
}
