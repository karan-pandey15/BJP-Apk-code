import { API_BASE_URL } from '@/api/config';
import { ApiError } from '@/api/client';
import { getAuthToken } from '@/auth/session';
import {
  deleteTemplateMedia as deleteTemplateMediaRequest,
  listTemplateMedia,
  uploadTemplateImage as uploadTemplateImageRequest,
} from '@/api/template-media';
import type {
  FabricJSON,
  TemplateDetail,
  TemplateMediaItem,
  TemplateSavePayload,
  TemplateSize,
} from '@/editor/fabric-editor/types';
import type { ImagePickerAsset } from 'expo-image-picker';

async function authHeaders(json = true): Promise<Record<string, string>> {
  const token = await getAuthToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (json) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = text;
    }
  }
  if (!response.ok) {
    const message =
      typeof parsed === 'object' && parsed && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, parsed);
  }
  return parsed as T;
}

export const CANVAS_SIZES: Record<TemplateSize, { width: number; height: number; ratio: string }> = {
  POST: { width: 1080, height: 1080, ratio: '1:1' },
  STORY: { width: 1080, height: 1920, ratio: '9:16' },
  BANNER: { width: 820, height: 312, ratio: '2.6:1' },
  CUSTOM: { width: 1080, height: 1080, ratio: '1:1' },
};

export function blankFabricJSON(
  sizeOrDims: TemplateSize | { width: number; height: number } = 'POST',
): FabricJSON {
  const dims =
    typeof sizeOrDims === 'string'
      ? CANVAS_SIZES[sizeOrDims]
      : {
          width: Math.max(100, Math.min(4000, Math.round(sizeOrDims.width))),
          height: Math.max(100, Math.min(4000, Math.round(sizeOrDims.height))),
        };
  return {
    version: '7.2.0',
    objects: [],
    background: '#ffffff',
    width: dims.width,
    height: dims.height,
  };
}

export async function fetchTemplateById(id: string): Promise<TemplateDetail> {
  const headers = await authHeaders();
  const response = await fetch(`${API_BASE_URL}/templates/${id}`, { headers });
  const data = await parseResponse<TemplateDetail | { template: TemplateDetail; success?: boolean }>(response);
  if (data && typeof data === 'object' && 'template' in data && data.template) {
    return data.template;
  }
  return data as TemplateDetail;
}

export async function createTemplate(payload: TemplateSavePayload): Promise<TemplateDetail> {
  const headers = await authHeaders();
  const response = await fetch(`${API_BASE_URL}/templates`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseResponse<TemplateDetail | { template: TemplateDetail }>(response);
  if (data && typeof data === 'object' && 'template' in data && data.template) {
    return data.template;
  }
  return data as TemplateDetail;
}

export async function updateTemplate(id: string, payload: TemplateSavePayload): Promise<TemplateDetail> {
  const headers = await authHeaders();
  const response = await fetch(`${API_BASE_URL}/templates/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseResponse<TemplateDetail | { template: TemplateDetail }>(response);
  if (data && typeof data === 'object' && 'template' in data && data.template) {
    return data.template;
  }
  return data as TemplateDetail;
}

export async function fetchTemplateMedia(): Promise<TemplateMediaItem[]> {
  return listTemplateMedia();
}

export async function uploadTemplateImage(
  asset: ImagePickerAsset,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const result = await uploadTemplateImageRequest(asset, onProgress);
  return result.url;
}

export async function deleteTemplateMedia(mediaId: string): Promise<void> {
  return deleteTemplateMediaRequest(mediaId);
}

export async function fetchCategoriesList(): Promise<{ _id?: string; name: string; id?: string }[]> {
  const headers = await authHeaders();
  try {
    const response = await fetch(`${API_BASE_URL}/categories`, { headers });
    const data = await parseResponse<unknown>(response);
    if (Array.isArray(data)) {
      return data
        .map((item) => {
          if (typeof item === 'string') return { name: item };
          if (item && typeof item === 'object' && 'name' in item) {
            const row = item as { _id?: string; id?: string; name?: string };
            return { _id: row._id || row.id, name: String(row.name || '') };
          }
          return null;
        })
        .filter((item): item is { _id?: string; name: string; id?: string } => !!item?.name);
    }
  } catch {
    // fall through
  }

  // Fallback: unique categories from templates list
  try {
    const response = await fetch(`${API_BASE_URL}/templates?limit=100`, { headers });
    const data = await parseResponse<{ templates?: { category?: string }[] }>(response);
    const set = new Set<string>();
    for (const template of data.templates ?? []) {
      if (template.category) set.add(template.category);
    }
    return Array.from(set).map((name) => ({ name }));
  } catch {
    return [];
  }
}
