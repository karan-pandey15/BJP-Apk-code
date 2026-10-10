import { Image, type ImageSourcePropType } from 'react-native';

export type ResolvedImageSource = {
  uri: string | number;
  width: number;
  height: number;
};

/** Fit an image inside a box using CSS-like `object-fit: contain`. */
export function fitContain(
  imageWidth: number,
  imageHeight: number,
  boxWidth: number,
  boxHeight: number,
  padding = 0,
) {
  const availableW = Math.max(1, boxWidth - padding * 2);
  const availableH = Math.max(1, boxHeight - padding * 2);
  const scale = Math.min(availableW / imageWidth, availableH / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    width,
    height,
    x: (boxWidth - width) / 2,
    y: (boxHeight - height) / 2,
    scale,
  };
}

/**
 * Web-safe asset resolver.
 * `Image.resolveAssetSource` is missing on react-native-web; on web `require()`
 * already returns `{ uri, width, height }`.
 */
export function resolveImageSource(source: ImageSourcePropType | string | number): ResolvedImageSource {
  if (typeof source === 'string') {
    return { uri: source, width: 1080, height: 1080 };
  }

  if (typeof source === 'number') {
    const resolve = Image.resolveAssetSource?.bind(Image);
    if (typeof resolve === 'function') {
      const resolved = resolve(source);
      return {
        uri: source,
        width: resolved?.width || 1080,
        height: resolved?.height || 1080,
      };
    }
    return { uri: source, width: 1080, height: 1080 };
  }

  if (source && typeof source === 'object') {
    if ('uri' in source && source.uri) {
      return {
        uri: source.uri,
        width: 'width' in source && typeof source.width === 'number' ? source.width : 1080,
        height: 'height' in source && typeof source.height === 'number' ? source.height : 1080,
      };
    }
  }

  return { uri: '', width: 1080, height: 1080 };
}

export function resolveAssetUri(source: ImageSourcePropType | string): string {
  const resolved = resolveImageSource(source);
  return typeof resolved.uri === 'string' ? resolved.uri : String(resolved.uri);
}

export function createId(prefix = 'layer') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

export function snap(value: number, target: number, threshold = 6) {
  return Math.abs(value - target) <= threshold ? target : value;
}

export function applyTextCase(text: string, mode: 'none' | 'uppercase' | 'lowercase' | 'capitalize') {
  if (mode === 'uppercase') return text.toUpperCase();
  if (mode === 'lowercase') return text.toLowerCase();
  if (mode === 'capitalize') {
    return text.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return text;
}
