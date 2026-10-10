/**
 * Native: burn overlays + clip using expo-media-engine when linked (EAS / dev client).
 * Falls back with a clear error in Expo Go (module not linked).
 */

import * as FileSystem from 'expo-file-system/legacy';

import type { ExportEditedVideoInput, ExportEditedVideoResult } from '@/utils/export-edited-video.types';
import { normalizeLocalUri } from '@/utils/persist-captured-image';

type MediaEngineModule = {
  isAvailable?: () => boolean;
  composeCompositeVideo: (config: Record<string, unknown>) => Promise<string>;
};

function loadMediaEngine(): MediaEngineModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@projectyoked/expo-media-engine');
    const engine = (mod?.default ?? mod) as MediaEngineModule;
    if (typeof engine?.composeCompositeVideo !== 'function') return null;
    if (typeof engine.isAvailable === 'function' && !engine.isAvailable()) return null;
    return engine;
  } catch {
    return null;
  }
}

export async function exportEditedVideo(
  input: ExportEditedVideoInput,
): Promise<ExportEditedVideoResult> {
  const engine = loadMediaEngine();
  if (!engine) {
    throw new Error(
      'Burned-in video export needs a native build (EAS APK / development build). Expo Go cannot encode edited video.',
    );
  }

  const width = input.width ?? 1080;
  const height = input.height ?? 1080;
  const trimStart = Math.max(0, input.trimStart || 0);
  const trimEnd = Math.max(trimStart + 0.5, input.trimEnd || trimStart + 0.5);
  const duration = Math.max(0.5, trimEnd - trimStart);

  const cacheDir = FileSystem.cacheDirectory;
  if (!cacheDir) {
    throw new Error('Cache directory is not available.');
  }

  const outputUri = `${cacheDir}bjp-edited-${Date.now()}.mp4`;
  const videoUri = normalizeLocalUri(input.videoUri);
  const overlayUri = input.overlayPngUri ? normalizeLocalUri(input.overlayPngUri) : null;

  const tracks: Record<string, unknown>[] = [
    {
      type: 'video',
      clips: [
        {
          uri: videoUri,
          startTime: 0,
          duration,
          clipStart: trimStart,
          clipEnd: trimEnd,
          resizeMode: 'contain',
        },
      ],
    },
  ];

  if (overlayUri) {
    // Full-frame transparent PNG of text/images — stretch to cover the composition.
    tracks.push({
      type: 'image',
      clips: [
        {
          uri: overlayUri,
          startTime: 0,
          duration,
          x: 0.5,
          y: 0.5,
          scale: 1,
          opacity: 1,
          resizeMode: 'stretch',
        },
      ],
    });
  }

  const resultUri = await engine.composeCompositeVideo({
    outputUri,
    width,
    height,
    frameRate: 30,
    quality: input.quality === 'medium' ? 'medium' : 'high',
    enablePassthrough: false,
    tracks,
  });

  return {
    uri: resultUri || outputUri,
    mimeType: 'video/mp4',
    ext: 'mp4',
  };
}
