import { apiRequest } from '@/api/client';
import { createTemplate } from '@/api/templates-editor';
import { getAuthToken } from '@/auth/session';
import { normalizeTemplate } from '@/editor/fabric-editor/normalize';
import type {
  FabricJSON,
  TemplateDetail,
  TemplatePlatform,
  TemplateSize,
} from '@/editor/fabric-editor/types';

export type AiImageQuality = 'medium' | 'high' | 'hd';

export type GenerateAiImageBody = {
  prompt: string;
  model?: string;
  width?: number;
  height?: number;
  seed?: number;
  quality?: AiImageQuality;
};

export type GenerateAiImageResult = {
  id: string;
  imageUrl: string;
  prompt?: string;
  model?: string;
};

function unwrapGenerate(parsed: unknown): GenerateAiImageResult {
  const root = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
  const data =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root;

  const id = String(data.id || data._id || '');
  const imageUrl = String(
    data.imageUrl || data.url || data.image || data.src || '',
  ).trim();

  if (!id || !imageUrl) {
    throw new Error('AI response did not include image id and url.');
  }
  if (!/^https?:\/\//i.test(imageUrl)) {
    throw new Error('AI returned an invalid image URL.');
  }

  return {
    id,
    imageUrl,
    prompt: data.prompt ? String(data.prompt) : undefined,
    model: data.model ? String(data.model) : undefined,
  };
}

/** POST /api/v1/ai/images/generate */
export async function generateAiImage(
  body: GenerateAiImageBody,
): Promise<GenerateAiImageResult> {
  const token = await getAuthToken();
  if (!token) throw new Error('Please login again to generate AI posters.');

  const parsed = await apiRequest<unknown>('/v1/ai/images/generate', {
    method: 'POST',
    token,
    body: {
      prompt: body.prompt.trim(),
      model: body.model || 'flux',
      width: body.width ?? 1024,
      height: body.height ?? 1024,
      seed: body.seed,
      quality: body.quality || 'high',
    },
  });

  return unwrapGenerate(parsed);
}

/** Fabric-compatible blank canvas with the AI image as a full-bleed background layer. */
export function buildAiPosterFabricJSON(
  imageUrl: string,
  width: number,
  height: number,
): FabricJSON {
  return {
    version: '7.2.0',
    background: '#ffffff',
    width,
    height,
    objects: [
      {
        type: 'image',
        version: '7.2.0',
        originX: 'left',
        originY: 'top',
        left: 0,
        top: 0,
        width,
        height,
        scaleX: 1,
        scaleY: 1,
        angle: 0,
        opacity: 1,
        visible: true,
        selectable: true,
        evented: true,
        src: imageUrl,
        crossOrigin: 'anonymous',
        id: `ai_bg_${Date.now().toString(36)}`,
        role: 'background',
        name: 'AI Poster',
        uppercase: false,
      },
    ],
  };
}

export function sizeMetaForDims(
  width: number,
  height: number,
): { size: TemplateSize; ratio: string; platform: TemplatePlatform } {
  if (width === height) return { size: 'POST', ratio: '1:1', platform: 'IG' };
  if (width === 1080 && height === 1920) return { size: 'STORY', ratio: '9:16', platform: 'IG' };
  if (width === 1080 && height === 1350) return { size: 'POST', ratio: '4:5', platform: 'IG' };
  if (width === 820 && height === 312) return { size: 'BANNER', ratio: '2.6:1', platform: 'FB' };
  if (width > height * 1.5) return { size: 'BANNER', ratio: `${width}:${height}`, platform: 'IG' };
  return { size: 'CUSTOM', ratio: `${width}:${height}`, platform: 'IG' };
}

export type SaveAiPosterArgs = {
  name: string;
  category: string;
  imageUrl: string;
  width: number;
  height: number;
  defaultText?: string;
};

/**
 * Same path as Template Editor first Save:
 * normalizeTemplate → POST /templates
 */
export async function saveAiPosterAsTemplate(args: SaveAiPosterArgs): Promise<TemplateDetail> {
  const url = (args.imageUrl || '').trim();
  if (!url || url.startsWith('blob:') || url.startsWith('file:')) {
    throw new Error('Only HTTPS Cloudinary image URLs can be saved to a template.');
  }

  const meta = sizeMetaForDims(args.width, args.height);
  const fabricJSON = buildAiPosterFabricJSON(url, args.width, args.height);

  const payload = normalizeTemplate({
    name: args.name.trim() || 'AI Poster',
    type: 'CONTENT',
    category: args.category || 'General',
    isHeroSection: false,
    scheduledDate: null,
    baseColor: '#ffffff',
    defaultText: args.defaultText || '',
    size: meta.size,
    ratio: meta.ratio,
    platform: meta.platform,
    fabricJSON,
    thumbnail: url,
  });

  return createTemplate(payload);
}
