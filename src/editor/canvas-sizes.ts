import type { TemplatePlatform, TemplateSize } from '@/editor/fabric-editor/types';

/** Web Lotus Admin canvas size IDs (query param `type=`). */
export type CanvasSizeId =
  | 'post'
  | 'story'
  | 'portrait'
  | 'fb_post'
  | 'banner'
  | 'twitter'
  | 'youtube'
  | 'linkedin'
  | 'custom';

export type CanvasSizePreset = {
  id: CanvasSizeId;
  name: string;
  label: string;
  width: number;
  height: number;
  ratio: string;
  /** API `size` field after normalizeTemplate */
  size: TemplateSize;
  platform: TemplatePlatform | 'LI';
  /** Short meta shown in editor header, e.g. IG POST */
  meta: string;
};

export const CANVAS_SIZE_PRESETS: CanvasSizePreset[] = [
  {
    id: 'post',
    name: 'Instagram Post',
    label: 'IG Post',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    size: 'POST',
    platform: 'IG',
    meta: 'IG POST',
  },
  {
    id: 'story',
    name: 'Instagram Story',
    label: 'IG Story',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    size: 'STORY',
    platform: 'IG',
    meta: 'IG STORY',
  },
  {
    id: 'portrait',
    name: 'Instagram Portrait',
    label: 'IG Portrait',
    width: 1080,
    height: 1350,
    ratio: '4:5',
    size: 'POST',
    platform: 'IG',
    meta: 'IG PORTRAIT',
  },
  {
    id: 'fb_post',
    name: 'Facebook Post',
    label: 'FB Post',
    width: 1200,
    height: 630,
    ratio: '1.91:1',
    size: 'POST',
    platform: 'FB',
    meta: 'FB POST',
  },
  {
    id: 'banner',
    name: 'Facebook Cover',
    label: 'FB Cover',
    width: 820,
    height: 312,
    ratio: '2.6:1',
    size: 'BANNER',
    platform: 'FB',
    meta: 'FB COVER',
  },
  {
    id: 'twitter',
    name: 'Twitter/X Post',
    label: 'Twitter Post',
    width: 1200,
    height: 675,
    ratio: '16:9',
    size: 'POST',
    platform: 'X',
    meta: 'X POST',
  },
  {
    id: 'youtube',
    name: 'YouTube Thumbnail',
    label: 'YT Thumbnail',
    width: 1280,
    height: 720,
    ratio: '16:9',
    size: 'POST',
    platform: 'YT',
    meta: 'YT THUMB',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Banner',
    label: 'LinkedIn Banner',
    width: 1584,
    height: 396,
    ratio: '4:1',
    size: 'BANNER',
    platform: 'LI',
    meta: 'LI BANNER',
  },
];

export type CreateTemplateParams = {
  sizeId: CanvasSizeId;
  width: number;
  height: number;
  size: TemplateSize;
  platform: TemplatePlatform | 'LI';
  ratio: string;
  meta: string;
  label: string;
};

export function resolveCanvasSize(
  sizeId: CanvasSizeId,
  customWidth?: number,
  customHeight?: number,
): CreateTemplateParams {
  if (sizeId === 'custom') {
    const width = clampDim(customWidth ?? 1080);
    const height = clampDim(customHeight ?? 1080);
    return {
      sizeId: 'custom',
      width,
      height,
      size: 'CUSTOM',
      platform: 'IG',
      ratio: `${width}:${height}`,
      meta: 'CUSTOM',
      label: 'Custom Size',
    };
  }

  const preset = CANVAS_SIZE_PRESETS.find((item) => item.id === sizeId) || CANVAS_SIZE_PRESETS[0];
  return {
    sizeId: preset.id,
    width: preset.width,
    height: preset.height,
    size: preset.size,
    platform: preset.platform,
    ratio: preset.ratio,
    meta: preset.meta,
    label: preset.label,
  };
}

function clampDim(value: number) {
  if (!Number.isFinite(value)) return 1080;
  return Math.max(100, Math.min(4000, Math.round(value)));
}

/** Map create-post option keys → default canvas size id. */
export function createOptionToSizeId(optionKey: string): CanvasSizeId {
  switch (optionKey) {
    case 'facebook':
      return 'fb_post';
    case 'instagram':
      return 'post';
    case 'custom':
      return 'custom';
    default:
      return 'post';
  }
}
