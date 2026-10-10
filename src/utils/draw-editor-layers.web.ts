/**
 * Draw Canva editor layers onto a 2D canvas (web export burn-in).
 */

import { Image as RNImage } from 'react-native';

import type { EditorLayer, ImageLayer, ShapeLayer, StickerLayer, TextLayer } from '@/editor/types';
import { applyTextCase } from '@/editor/utils';

export type LayerImageCache = Map<string, HTMLImageElement>;

function resolveLayerImageUri(uri: string | number): string | null {
  if (typeof uri === 'string') return uri;
  try {
    const resolved = RNImage.resolveAssetSource(uri);
    return resolved?.uri ?? null;
  } catch {
    return null;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function cssFont(layer: TextLayer): string {
  const style = layer.italic ? 'italic' : 'normal';
  const weight = layer.fontWeight === '700' ? '700' : '400';
  const family = layer.fontFamily?.includes('Poppins')
    ? 'Poppins, sans-serif'
    : layer.fontFamily?.includes('Inter')
      ? 'Inter, sans-serif'
      : 'sans-serif';
  return `${style} ${weight} ${layer.fontSize}px ${family}`;
}

function drawText(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  const text = applyTextCase(layer.text, layer.textCase);
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.translate(-layer.width / 2, -layer.height / 2);

  if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
    ctx.fillStyle = layer.backgroundColor;
    const r = layer.borderRadius || 0;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(0, 0, layer.width, layer.height, r);
    } else {
      ctx.rect(0, 0, layer.width, layer.height);
    }
    ctx.fill();
  }

  ctx.fillStyle = layer.color || '#000';
  ctx.font = cssFont(layer);
  ctx.textBaseline = 'middle';
  ctx.textAlign =
    layer.align === 'center' ? 'center' : layer.align === 'right' ? 'right' : 'left';
  const x =
    layer.align === 'center' ? layer.width / 2 : layer.align === 'right' ? layer.width - 8 : 8;
  const y = layer.height / 2;

  if (layer.outline) {
    ctx.strokeStyle = layer.outlineColor || '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y, layer.width - 16);
  }
  ctx.fillText(text, x, y, layer.width - 16);
  ctx.restore();
}

function drawSticker(ctx: CanvasRenderingContext2D, layer: StickerLayer) {
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.font = `${Math.max(12, layer.height * 0.8)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(layer.content, 0, 0);
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, layer: ShapeLayer) {
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.fillStyle = layer.fill || '#FF6F00';
  ctx.strokeStyle = layer.stroke || 'transparent';
  ctx.lineWidth = layer.strokeWidth || 0;
  const w = layer.width;
  const h = layer.height;
  ctx.beginPath();
  if (layer.shape === 'circle') {
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(-w / 2, -h / 2, w, h);
  }
  ctx.fill();
  if (layer.strokeWidth > 0) ctx.stroke();
  ctx.restore();
}

/** Preload image layers so each video frame can paint synchronously. */
export async function preloadEditorLayerImages(layers: EditorLayer[]): Promise<LayerImageCache> {
  const cache: LayerImageCache = new Map();
  const visible = layers.filter((l) => !l.hidden && l.type === 'image') as ImageLayer[];
  await Promise.all(
    visible.map(async (layer) => {
      const src = resolveLayerImageUri(layer.uri);
      if (!src || cache.has(src)) return;
      const img = await loadHtmlImage(src);
      if (img) cache.set(src, img);
    }),
  );
  return cache;
}

/** Synchronous paint of visible layers (call after preloadEditorLayerImages). */
export function paintEditorLayers(
  ctx: CanvasRenderingContext2D,
  layers: EditorLayer[],
  imageCache: LayerImageCache,
): void {
  const visible = [...layers].filter((l) => !l.hidden).sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of visible) {
    if (layer.type === 'text') {
      drawText(ctx, layer);
    } else if (layer.type === 'sticker' || layer.type === 'emoji') {
      drawSticker(ctx, layer);
    } else if (layer.type === 'shape') {
      drawShape(ctx, layer);
    } else if (layer.type === 'image') {
      const src = resolveLayerImageUri(layer.uri);
      const img = src ? imageCache.get(src) : undefined;
      if (!img) continue;
      ctx.save();
      ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.scale(layer.flipH ? -1 : 1, layer.flipV ? -1 : 1);
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height);
      ctx.restore();
    }
  }
}
