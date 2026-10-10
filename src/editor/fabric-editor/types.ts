export type TemplateSize = 'POST' | 'STORY' | 'BANNER' | 'CUSTOM';
export type TemplatePlatform = 'IG' | 'FB' | 'X' | 'YT' | 'LI' | 'OTHER';
export type TemplateType = 'CONTENT' | string;
export type LayerRole = 'none' | 'title' | 'subtitle' | 'background';

export type FabricObject = {
  type?: string;
  version?: string;
  id?: string;
  role?: LayerRole | string;
  uppercase?: boolean;
  selectable?: boolean;
  evented?: boolean;
  name?: string;
  lang?: string;
  latinSource?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  opacity?: number;
  visible?: boolean;
  fill?: string | null;
  stroke?: string | null;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  fontStyle?: string;
  textAlign?: string;
  src?: string;
  [key: string]: unknown;
};

export type FabricJSON = {
  version?: string;
  objects: FabricObject[];
  background?: string;
  backgroundImage?: unknown;
  width?: number;
  height?: number;
  [key: string]: unknown;
};

export type TemplateImageLayer = {
  image?: string;
  url?: string;
  imageUrl?: string;
  fit?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  left?: number;
  top?: number;
  angle?: number;
  opacity?: number;
  zIndex?: number;
  isBackground?: boolean;
  role?: string;
  _id?: string;
};

export type TemplateTextLayer = {
  text: string;
  font?: string;
  fontFamily?: string;
  size?: number;
  fontSize?: number;
  sizeRatio?: number;
  color?: string;
  fill?: string;
  x?: number;
  y?: number;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  angle?: number;
  opacity?: number;
  zIndex?: number;
  bold?: boolean;
  italic?: boolean;
  alignment?: string;
  textAlign?: string;
  letterSpacing?: number;
  lineHeight?: number;
  uppercase?: boolean;
  strokeColor?: string;
  strokeWidth?: number;
  role?: string;
  _id?: string;
};

export type TemplateTitleBlock = {
  text: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  fill?: string;
  color?: string;
  left?: number;
  top?: number;
  width?: number;
  textAlign?: string;
  role?: 'title' | 'subtitle' | string;
  [key: string]: unknown;
};

export type TemplateDetail = {
  _id: string;
  name?: string;
  type?: TemplateType;
  category?: string;
  categoryId?: string;
  isHeroSection?: boolean;
  scheduledDate?: string | null;
  baseColor?: string;
  defaultText?: string;
  size?: TemplateSize;
  ratio?: string;
  platform?: TemplatePlatform | string;
  images?: TemplateImageLayer[];
  textLayers?: TemplateTextLayer[];
  title?: TemplateTitleBlock | string | null;
  subtitle?: TemplateTitleBlock | string | null;
  fabricJSON?: FabricJSON | null;
  imageUrl?: string;
  thumbnail?: string;
};

export type TemplateSavePayload = {
  name: string;
  type: TemplateType;
  category: string;
  categoryId?: string;
  isHeroSection: boolean;
  scheduledDate: string | null;
  baseColor: string;
  defaultText: string;
  size: TemplateSize;
  ratio: string;
  platform: TemplatePlatform | string;
  images: Array<Record<string, unknown>>;
  title?: TemplateTitleBlock | null;
  subtitle?: TemplateTitleBlock | null;
  textLayers: Array<Record<string, unknown>>;
  fabricJSON: FabricJSON;
  thumbnail?: string;
};

export type TemplateMediaItem = {
  _id?: string;
  id?: string;
  url?: string;
  imageUrl?: string;
  image?: string;
  public_id?: string;
  publicId?: string;
  name?: string;
  createdAt?: string;
};

export type EditorLayerInfo = {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  role: string;
  thumb?: string;
};

export type EditorSelectionInfo = {
  id: string | null;
  type: string | null;
  role: string;
  text?: string;
  fill?: string;
  stroke?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  textAlign?: string;
  opacity?: number;
};

export const COLOR_PRESETS = [
  '#FF6B00',
  '#FFFFFF',
  '#000000',
  '#EF4444',
  '#22C55E',
  '#3B82F6',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
] as const;

export const SHAPE_KINDS = [
  'rectangle',
  'line',
  'arrow',
  'ellipse',
  'polygon',
  'star',
  'triangle',
  'circle',
] as const;

export type ShapeKind = (typeof SHAPE_KINDS)[number];
