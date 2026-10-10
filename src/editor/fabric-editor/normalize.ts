import { CANVAS_SIZES } from '@/api/templates-editor';
import type {
  FabricJSON,
  FabricObject,
  TemplateSavePayload,
  TemplateSize,
  TemplateTitleBlock,
} from './types';

function uid(prefix = 'obj') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isTextObject(obj: FabricObject) {
  const type = String(obj.type || '').toLowerCase();
  return type.includes('text') || type === 'itext' || type === 'textbox';
}

function isImageObject(obj: FabricObject) {
  const type = String(obj.type || '').toLowerCase();
  return type === 'image';
}

function srcOf(obj: FabricObject): string {
  return String(obj.src || obj.getSrc || '');
}

/** Ensure custom props exist before serialize. */
export function ensureObjectMeta(obj: FabricObject): FabricObject {
  return {
    ...obj,
    id: obj.id || uid('layer'),
    role: obj.role || 'none',
    selectable: obj.selectable !== false,
    evented: obj.evented !== false,
    uppercase: !!obj.uppercase,
    name: obj.name || obj.type || 'Object',
  };
}

export function stripBlobSources(fabricJSON: FabricJSON): FabricJSON {
  return {
    ...fabricJSON,
    objects: (fabricJSON.objects || []).filter((obj) => {
      if (!isImageObject(obj)) return true;
      const src = srcOf(obj);
      return !!src && !src.startsWith('blob:');
    }),
  };
}

export function hasPendingBlobSources(fabricJSON: FabricJSON): boolean {
  return (fabricJSON.objects || []).some((obj) => {
    if (!isImageObject(obj)) return false;
    const src = srcOf(obj);
    return (
      !src ||
      src.startsWith('blob:') ||
      src.startsWith('file:') ||
      src.startsWith('content:') ||
      src.startsWith('ph://')
    );
  });
}

function mapImageLayer(obj: FabricObject, canvasW: number, canvasH: number, index: number) {
  const width = (obj.width || 0) * (obj.scaleX || 1);
  const height = (obj.height || 0) * (obj.scaleY || 1);
  const left = obj.left ?? 0;
  const top = obj.top ?? 0;
  return {
    image: srcOf(obj),
    url: srcOf(obj),
    fit: 'contain',
    type: 'image',
    left,
    top,
    width,
    height,
    scaleX: obj.scaleX || 1,
    scaleY: obj.scaleY || 1,
    scale: obj.scaleX || 1,
    angle: obj.angle || 0,
    opacity: obj.opacity ?? 1,
    zIndex: index,
    isBackground: obj.role === 'background',
    role: obj.role || 'none',
    // normalized coords used by some clients
    x: canvasW ? left / canvasW : 0,
    y: canvasH ? top / canvasH : 0,
  };
}

function mapTextLayer(obj: FabricObject, index: number) {
  return {
    text: String(obj.text || ''),
    font: String(obj.fontFamily || 'Inter'),
    fontFamily: String(obj.fontFamily || 'Inter'),
    size: Number(obj.fontSize || 32),
    fontSize: Number(obj.fontSize || 32),
    color: String(obj.fill || obj.color || '#000000'),
    fill: String(obj.fill || obj.color || '#000000'),
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    x: obj.left ?? 0,
    y: obj.top ?? 0,
    width: (obj.width || 0) * (obj.scaleX || 1),
    height: (obj.height || 0) * (obj.scaleY || 1),
    angle: obj.angle || 0,
    opacity: obj.opacity ?? 1,
    zIndex: index,
    bold: String(obj.fontWeight || '') === 'bold' || Number(obj.fontWeight) >= 600,
    italic: String(obj.fontStyle || '') === 'italic',
    alignment: String(obj.textAlign || 'left'),
    textAlign: String(obj.textAlign || 'left'),
    letterSpacing: Number(obj.charSpacing || 0),
    lineHeight: Number(obj.lineHeight || 1.16),
    uppercase: !!obj.uppercase,
    strokeColor: String(obj.stroke || '#000000'),
    strokeWidth: Number(obj.strokeWidth || 0),
    role: obj.role || 'none',
  };
}

function asTitleBlock(obj: FabricObject, role: 'title' | 'subtitle'): TemplateTitleBlock {
  return {
    text: String(obj.text || ''),
    fontSize: Number(obj.fontSize || 32),
    fontFamily: String(obj.fontFamily || 'Inter'),
    fontWeight: obj.fontWeight || '400',
    fill: String(obj.fill || '#000000'),
    color: String(obj.fill || '#000000'),
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    width: (obj.width || 0) * (obj.scaleX || 1),
    textAlign: String(obj.textAlign || 'left'),
    role,
  };
}

export type NormalizeInput = {
  name: string;
  type?: string;
  category: string;
  categoryId?: string;
  isHeroSection: boolean;
  scheduledDate: string | null;
  baseColor?: string;
  defaultText?: string;
  size: TemplateSize;
  ratio?: string;
  platform?: string;
  fabricJSON: FabricJSON;
  thumbnail?: string;
};

/** Match web normalizeTemplate — keep fabricJSON as source of truth. */
export function normalizeTemplate(input: NormalizeInput): TemplateSavePayload {
  const sizeMeta = CANVAS_SIZES[input.size] || CANVAS_SIZES.POST;
  const fabricJSON = stripBlobSources({
    ...input.fabricJSON,
    version: input.fabricJSON.version || '7.2.0',
    width: input.fabricJSON.width || sizeMeta.width,
    height: input.fabricJSON.height || sizeMeta.height,
    background: input.fabricJSON.background || input.baseColor || '#ffffff',
    objects: (input.fabricJSON.objects || []).map(ensureObjectMeta),
  });

  const canvasW = Number(fabricJSON.width || sizeMeta.width);
  const canvasH = Number(fabricJSON.height || sizeMeta.height);
  const objects = fabricJSON.objects || [];

  const images = objects
    .map((obj, index) => ({ obj, index }))
    .filter(({ obj }) => isImageObject(obj) && srcOf(obj))
    .map(({ obj, index }) => mapImageLayer(obj, canvasW, canvasH, index));

  const textObjects = objects
    .map((obj, index) => ({ obj, index }))
    .filter(({ obj }) => isTextObject(obj));

  const titleObj = textObjects.find(({ obj }) => obj.role === 'title')?.obj;
  const subtitleObj = textObjects.find(({ obj }) => obj.role === 'subtitle')?.obj;

  const textLayers = textObjects
    .filter(({ obj }) => obj.role !== 'title' && obj.role !== 'subtitle')
    .map(({ obj, index }) => mapTextLayer(obj, index));

  const defaultText =
    input.defaultText ||
    textObjects.map(({ obj }) => String(obj.text || '').trim()).find(Boolean) ||
    '';

  const ratio =
    input.ratio ||
    (input.size === 'CUSTOM' ? `${canvasW}:${canvasH}` : sizeMeta.ratio);

  return {
    name: input.name.trim() || 'Untitled Template',
    type: input.type || 'CONTENT',
    category: input.category || 'General',
    categoryId: input.categoryId,
    isHeroSection: !!input.isHeroSection,
    scheduledDate: input.scheduledDate,
    baseColor: String(fabricJSON.background || input.baseColor || '#ffffff'),
    defaultText,
    size: input.size,
    ratio,
    platform: input.platform || 'IG',
    images,
    title: titleObj ? asTitleBlock(titleObj, 'title') : null,
    subtitle: subtitleObj ? asTitleBlock(subtitleObj, 'subtitle') : null,
    textLayers,
    fabricJSON,
    thumbnail: input.thumbnail,
  };
}
