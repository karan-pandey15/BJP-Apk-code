import type {
  EditorLayerInfo,
  EditorSelectionInfo,
  FabricJSON,
  ShapeKind,
} from './types';

export type FabricBridgeState = {
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  layers: EditorLayerInfo[];
  selection: EditorSelectionInfo;
  dirty: boolean;
};

export type FabricWebViewHandle = {
  init: (opts: {
    width: number;
    height: number;
    background?: string;
    fabricJSON?: FabricJSON | null;
  }) => void;
  addImage: (url: string) => void;
  addText: (opts: {
    text?: string;
    fontSize?: number;
    fontWeight?: string;
    fill?: string;
    role?: string;
    name?: string;
  }) => void;
  addShape: (opts: {
    kind: ShapeKind;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    solidFill?: boolean;
  }) => void;
  setZoom: (zoomPct: number) => void;
  undo: () => void;
  redo: () => void;
  selectLayer: (id: string) => void;
  reorderLayers: (idsFrontToBack: string[]) => void;
  setVisible: (id: string, visible: boolean) => void;
  setLocked: (id: string, locked: boolean) => void;
  deleteLayer: (id?: string) => void;
  updateSelected: (props: Record<string, unknown>) => void;
  bring: (dir: 'forward' | 'backward' | 'front' | 'back') => void;
  exportCanvas: () => void;
};

export type FabricWebViewProps = {
  onReady?: () => void;
  onState?: (state: FabricBridgeState) => void;
  onExported?: (payload: {
    fabricJSON: FabricJSON;
    thumbnail: string;
    width: number;
    height: number;
    background: string;
  }) => void;
  onError?: (message: string) => void;
  onLoaded?: () => void;
};

export function parseFabricBridgeMessage(
  raw: unknown,
  handlers: {
    onReady?: () => void;
    onLoaded?: () => void;
    onState?: (state: FabricBridgeState) => void;
    onExported?: FabricWebViewProps['onExported'];
    onError?: (message: string) => void;
  },
) {
  try {
    const data =
      typeof raw === 'string'
        ? (JSON.parse(raw) as Record<string, unknown>)
        : (raw as Record<string, unknown>);
    if (!data || typeof data !== 'object') return;

    if (data.type === 'ready') handlers.onReady?.();
    if (data.type === 'loaded') handlers.onLoaded?.();
    if (data.type === 'state') {
      handlers.onState?.({
        canUndo: !!data.canUndo,
        canRedo: !!data.canRedo,
        zoom: Number(data.zoom || 100),
        layers: (data.layers as EditorLayerInfo[]) || [],
        selection:
          (data.selection as EditorSelectionInfo) || {
            id: null,
            type: null,
            role: 'none',
          },
        dirty: !!data.dirty,
      });
    }
    if (data.type === 'exported') {
      handlers.onExported?.({
        fabricJSON: data.fabricJSON as FabricJSON,
        thumbnail: String(data.thumbnail || ''),
        width: Number(data.width || 1080),
        height: Number(data.height || 1080),
        background: String(data.background || '#ffffff'),
      });
    }
    if (data.type === 'error') {
      handlers.onError?.(String(data.message || 'Editor error'));
    }
  } catch {
    // ignore malformed
  }
}
