import type { ImageSourcePropType } from 'react-native';

export type LayerType = 'image' | 'text' | 'sticker' | 'shape' | 'emoji' | 'draw';

export type ShapeKind =
  | 'rectangle'
  | 'circle'
  | 'triangle'
  | 'arrow'
  | 'heart'
  | 'line'
  | 'polygon'
  | 'star'
  | 'speech';

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type TextCase = 'none' | 'uppercase' | 'lowercase' | 'capitalize';

export type LayerBase = {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  zIndex: number;
};

export type ImageLayer = LayerBase & {
  type: 'image';
  uri: string | number;
  flipH: boolean;
  flipV: boolean;
  keepAspect: boolean;
  filters: ImageFilters;
};

export type TextLayer = LayerBase & {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '700';
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  letterSpacing: number;
  lineHeight: number;
  align: TextAlign;
  textCase: TextCase;
  color: string;
  backgroundColor: string;
  padding: number;
  borderRadius: number;
  shadow: boolean;
  outline: boolean;
  outlineColor: string;
};

export type StickerLayer = LayerBase & {
  type: 'sticker' | 'emoji';
  content: string;
};

export type ShapeLayer = LayerBase & {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
};

export type DrawLayer = LayerBase & {
  type: 'draw';
  paths: DrawPath[];
};

export type DrawPath = {
  id: string;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  opacity: number;
  tool: 'brush' | 'marker' | 'pencil' | 'highlighter' | 'eraser';
};

export type EditorLayer = ImageLayer | TextLayer | StickerLayer | ShapeLayer | DrawLayer;

export type ImageFilters = {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  grayscale: number;
  sepia: number;
  intensity: number;
};

export type CanvasPreset = 'instagram' | 'story' | 'youtube' | 'a4' | 'portrait' | 'landscape' | 'custom';

export type EditorTool =
  | 'select'
  | 'bg'
  | 'image'
  | 'text'
  | 'leader'
  | 'sticker'
  | 'emoji'
  | 'shape'
  | 'draw'
  | 'filter'
  | 'crop'
  | 'more';

export type EditorProject = {
  id: string;
  title: string;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  layers: EditorLayer[];
  selectedIds: string[];
  showGrid: boolean;
  snapEnabled: boolean;
  keepAspectDefault: boolean;
  updatedAt: number;
};

export type TemplateSeed = {
  title: string;
  image: ImageSourcePropType;
  previewImage?: ImageSourcePropType;
};

export const DEFAULT_FILTERS: ImageFilters = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  intensity: 1,
};

export const CANVAS_PRESETS: Record<Exclude<CanvasPreset, 'custom'>, { width: number; height: number }> = {
  instagram: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
  youtube: { width: 1280, height: 720 },
  a4: { width: 1240, height: 1754 },
  portrait: { width: 1080, height: 1350 },
  landscape: { width: 1920, height: 1080 },
};
