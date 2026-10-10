import type { ExportEditedVideoInput, ExportEditedVideoResult } from '@/utils/export-edited-video.types';

/**
 * Fallback when platform files are not resolved — never save a fake “edited” original.
 */
export async function exportEditedVideo(
  _input: ExportEditedVideoInput,
): Promise<ExportEditedVideoResult> {
  throw new Error('Video export is not available on this platform.');
}
