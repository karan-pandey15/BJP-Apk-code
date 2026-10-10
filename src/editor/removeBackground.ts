import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';

const REMOVE_BG_URL = 'https://api.remove.bg/v1.0/removebg';
const MAX_EDGE = 1920;
const REMOVE_BG_FALLBACK_KEY = 'ps34fg13SrABvZhGPKsEv3Wh';

export type RemoveBackgroundResult = {
  uri: string;
  width?: number;
  height?: number;
};

function getApiKey() {
  const fromEnv = process.env.EXPO_PUBLIC_REMOVE_BG_API_KEY?.trim();
  if (fromEnv && fromEnv !== 'your_remove_bg_api_key_here') {
    return fromEnv;
  }
  return REMOVE_BG_FALLBACK_KEY;
}

/** Keep full photo visible — scale down large images without cropping. */
export async function prepareImageForUpload(uri: string): Promise<{
  uri: string;
  width: number;
  height: number;
}> {
  const probe = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  const longest = Math.max(probe.width, probe.height);
  if (longest <= MAX_EDGE) {
    return { uri: probe.uri, width: probe.width, height: probe.height };
  }

  const scale = MAX_EDGE / longest;
  const width = Math.round(probe.width * scale);
  const height = Math.round(probe.height * scale);
  const resized = await ImageManipulator.manipulateAsync(
    probe.uri,
    [{ resize: { width, height } }],
    { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG },
  );
  return { uri: resized.uri, width: resized.width, height: resized.height };
}

function guessMime(uri: string) {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  return 'image/jpeg';
}

async function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  // btoa is available on web and most RN Hermes builds via global
  if (typeof globalThis.btoa === 'function') {
    return globalThis.btoa(binary);
  }
  // Fallback tiny base64 encoder
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const triplet = (a << 16) | (b << 8) | c;
    output += chars[(triplet >> 18) & 63];
    output += chars[(triplet >> 12) & 63];
    output += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : '=';
    output += i + 2 < bytes.length ? chars[triplet & 63] : '=';
  }
  return output;
}

async function savePngResult(buffer: ArrayBuffer): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = new Blob([buffer], { type: 'image/png' });
    return URL.createObjectURL(blob);
  }

  const base64 = await arrayBufferToBase64(buffer);
  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!dir) throw new Error('No writable directory available.');
  const path = `${dir}remove-bg-${Date.now()}.png`;
  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return path;
}

/**
 * Removes image background via remove.bg API.
 * Uses FormData on Web and base64 JSON payload on Native (Android/iOS)
 * to avoid React Native FormData file stream issues in production APK builds.
 * @see https://www.remove.bg/api
 */
export async function removeBackground(imageUri: string): Promise<RemoveBackgroundResult> {
  const apiKey = getApiKey();
  const prepared = await prepareImageForUpload(imageUri);

  if (Platform.OS === 'web') {
    const formData = new FormData();
    formData.append('size', 'auto');
    formData.append('format', 'png');
    formData.append('type', 'auto');

    if (prepared.uri.startsWith('blob:') || prepared.uri.startsWith('data:')) {
      const res = await fetch(prepared.uri);
      const blob = await res.blob();
      formData.append('image_file', blob, 'photo.jpg');
    } else {
      formData.append('image_url', prepared.uri);
    }

    let response: Response;
    try {
      response = await fetch(REMOVE_BG_URL, {
        method: 'POST',
        headers: {
          'X-Api-Key': apiKey,
          Accept: 'image/*',
        },
        body: formData,
      });
    } catch {
      throw new Error('Please connect to the internet to remove photo background.');
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as {
          errors?: { title?: string; code?: string }[];
        };
        detail = errJson.errors?.[0]?.title || detail;
      } catch {
        // ignore parse errors
      }
      throw new Error(detail);
    }

    const buffer = await response.arrayBuffer();
    const uri = await savePngResult(buffer);
    return { uri, width: prepared.width, height: prepared.height };
  }

  // Native Android APK / iOS: Use base64 payload over JSON for 100% reliable network transfers
  const base64 = await FileSystem.readAsStringAsync(prepared.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  let response: Response;
  try {
    response = await fetch(REMOVE_BG_URL, {
      method: 'POST',
      headers: {
        'X-Api-Key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'image/*',
      },
      body: JSON.stringify({
        image_file_b64: base64,
        size: 'auto',
        format: 'png',
        type: 'auto',
      }),
    });
  } catch {
    throw new Error('Please connect to the internet to remove photo background.');
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as {
        errors?: { title?: string; code?: string }[];
      };
      detail = errJson.errors?.[0]?.title || detail;
    } catch {
      // ignore parse errors
    }
    throw new Error(detail);
  }

  const buffer = await response.arrayBuffer();
  const uri = await savePngResult(buffer);
  return { uri, width: prepared.width, height: prepared.height };
}

export type SanitizedBgError = {
  title: string;
  message: string;
  tip?: string;
  fallbackNote?: string;
};

export function parseRemoveBgError(error: unknown): SanitizedBgError {
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  // 1. Check for foreground identification failure (the exact issue in user screenshot)
  if (
    rawMessage.toLowerCase().includes('foreground') ||
    rawMessage.toLowerCase().includes('identify') ||
    rawMessage.toLowerCase().includes('subject')
  ) {
    return {
      title: "Couldn't Remove Background",
      message: "The AI couldn't clearly detect a person or main subject in this photo.",
      tip: 'For best cutout results, choose a photo with good lighting and a distinct person, face, or object.',
      fallbackNote: 'Your original photo was kept and placed on your canvas so you can continue creating.',
    };
  }

  // 2. Check for network / internet connection error
  if (
    rawMessage.toLowerCase().includes('internet') ||
    rawMessage.toLowerCase().includes('network') ||
    rawMessage.toLowerCase().includes('fetch')
  ) {
    return {
      title: 'Connection Issue',
      message: 'Could not connect to the background removal service.',
      tip: 'Please check your Wi-Fi or mobile data connection and try again.',
      fallbackNote: 'Your original photo was kept so you can continue creating your post.',
    };
  }

  // 3. Check for file size or resolution limits
  if (
    rawMessage.toLowerCase().includes('size') ||
    rawMessage.toLowerCase().includes('large') ||
    rawMessage.toLowerCase().includes('resolution') ||
    rawMessage.toLowerCase().includes('format')
  ) {
    return {
      title: 'Unsupported Photo',
      message: 'This photo format or resolution could not be processed by the cutout service.',
      tip: 'Please choose a standard JPG or PNG photo (under 12MB).',
      fallbackNote: 'Your original photo was kept so you can continue creating your post.',
    };
  }

  // 4. Rate limit / quota / service busy
  if (
    rawMessage.toLowerCase().includes('rate') ||
    rawMessage.toLowerCase().includes('quota') ||
    rawMessage.toLowerCase().includes('limit') ||
    rawMessage.toLowerCase().includes('busy')
  ) {
    return {
      title: 'Service Temporarily Busy',
      message: 'The AI cutout service is receiving high volume right now.',
      tip: 'Please try again in a few moments.',
      fallbackNote: 'Your original photo was kept so you can continue creating your post.',
    };
  }

  // 5. Clean up any raw URLs or HTTP error codes
  let clean = rawMessage
    .replace(/https?:\/\/[^\s]+/gi, '')
    .replace(/For details and recommendations see/gi, '')
    .replace(/HTTP \d+/gi, '')
    .trim();

  if (!clean || clean.length < 5) {
    clean = 'We were unable to automatically remove the background from this image.';
  }

  return {
    title: 'Background Removal Notice',
    message: clean,
    tip: 'Choose a well-lit photo with a distinct person or object for clean AI cutouts.',
    fallbackNote: 'Your original photo was kept so you can continue creating your post.',
  };
}
