import type { EditorLayer } from '@/editor/types';

export type ExportEditedVideoInput = {
  videoUri: string;
  overlayPngUri?: string | null;
  /** Prefer drawing these on web (more reliable than offscreen PNG capture). */
  layers?: EditorLayer[];
  trimStart: number;
  trimEnd: number;
  width?: number;
  height?: number;
  /** Prefer higher bitrate when supported */
  quality?: 'high' | 'medium';
};

export type ExportEditedVideoResult = {
  uri: string;
  mimeType: string;
  /** File extension without dot */
  ext: string;
};
