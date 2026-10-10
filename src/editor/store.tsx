import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import type { ImageSourcePropType } from 'react-native';

import { DEFAULT_FILTERS, type EditorLayer, type EditorProject, type EditorTool, type ImageLayer, type TextLayer } from '@/editor/types';
import { createId, fitContain, resolveImageSource } from '@/editor/utils';

const STORAGE_KEY = 'bjp-canva-editor-project-v1';
const RESTORE_FLAG = 'bjp-canva-editor-restore-v1';

type HistoryState = {
  past: EditorProject[];
  present: EditorProject;
  future: EditorProject[];
};

type Action =
  | { type: 'REPLACE'; project: EditorProject; pushHistory?: boolean }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SELECT'; ids: string[] }
  | { type: 'SET_TOOL'; tool: EditorTool }
  | { type: 'UPDATE_LAYER'; id: string; patch: Partial<EditorLayer>; pushHistory?: boolean }
  | { type: 'ADD_LAYER'; layer: EditorLayer; select?: boolean }
  | { type: 'DELETE_SELECTED' }
  | { type: 'DUPLICATE_SELECTED' }
  | { type: 'REORDER'; mode: 'forward' | 'backward' | 'front' | 'back' }
  | { type: 'TOGGLE_LOCK' }
  | { type: 'TOGGLE_HIDE' }
  | { type: 'SET_BG'; color: string }
  | { type: 'RESET_TRANSFORMS' };

type EditorContextValue = {
  project: EditorProject;
  tool: EditorTool;
  canUndo: boolean;
  canRedo: boolean;
  selected: EditorLayer[];
  hydrated: boolean;
  dispatch: React.Dispatch<Action>;
  undo: () => void;
  redo: () => void;
  select: (ids: string[]) => void;
  setTool: (tool: EditorTool) => void;
  updateLayer: (id: string, patch: Partial<EditorLayer>, pushHistory?: boolean) => void;
  addImageFromUri: (uri: string | number, naturalWidth: number, naturalHeight: number) => void;
  addTemplateImage: (source: ImageSourcePropType | string | number) => void;
  addText: (text?: string) => void;
  addSticker: (content: string, asEmoji?: boolean) => void;
  addShape: (shape: 'rectangle' | 'circle' | 'triangle' | 'star') => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  reorderSelected: (mode: 'forward' | 'backward' | 'front' | 'back') => void;
  toggleLock: () => void;
  toggleHide: () => void;
  setBackground: (color: string) => void;
  resetTransforms: () => void;
  persist: () => Promise<void>;
  markRestoreOnNextMount: () => Promise<void>;
};

const EditorToolContext = createContext<EditorTool>('text');
const EditorContext = createContext<EditorContextValue | null>(null);

function cloneProject(project: EditorProject): EditorProject {
  return JSON.parse(JSON.stringify(project)) as EditorProject;
}

function sortLayers(layers: EditorLayer[]) {
  return [...layers].sort((a, b) => a.zIndex - b.zIndex);
}

function nextZ(layers: EditorLayer[]) {
  return layers.reduce((max, layer) => Math.max(max, layer.zIndex), 0) + 1;
}

function createEmptyProject(title = 'Untitled Post'): EditorProject {
  return {
    id: createId('project'),
    title,
    canvasWidth: 1080,
    canvasHeight: 1080,
    backgroundColor: '#FFFFFF',
    layers: [],
    selectedIds: [],
    showGrid: false,
    snapEnabled: true,
    keepAspectDefault: true,
    updatedAt: Date.now(),
  };
}

function pushHistory(state: HistoryState, next: EditorProject): HistoryState {
  return {
    past: [...state.past, cloneProject(state.present)].slice(-80),
    present: { ...next, updatedAt: Date.now() },
    future: [],
  };
}

function reducer(state: HistoryState & { tool: EditorTool }, action: Action): HistoryState & { tool: EditorTool } {
  const { present } = state;

  switch (action.type) {
    case 'REPLACE': {
      if (action.pushHistory === false) {
        return { ...state, present: action.project, past: [], future: [] };
      }
      return { ...state, ...pushHistory(state, action.project) };
    }
    case 'UNDO': {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [cloneProject(present), ...state.future],
      };
    }
    case 'REDO': {
      const next = state.future[0];
      if (!next) return state;
      return {
        ...state,
        past: [...state.past, cloneProject(present)],
        present: next,
        future: state.future.slice(1),
      };
    }
    case 'SELECT': {
      const same =
        present.selectedIds.length === action.ids.length &&
        present.selectedIds.every((id, index) => id === action.ids[index]);
      if (same) return state;
      return { ...state, present: { ...present, selectedIds: action.ids } };
    }
    case 'SET_TOOL':
      return { ...state, tool: action.tool };
    case 'UPDATE_LAYER': {
      const layers = present.layers.map((layer) =>
        layer.id === action.id ? ({ ...layer, ...action.patch } as EditorLayer) : layer,
      );
      const next = { ...present, layers };
      if (action.pushHistory === false) {
        return { ...state, present: { ...next, updatedAt: Date.now() } };
      }
      return { ...state, ...pushHistory(state, next) };
    }
    case 'ADD_LAYER': {
      const layers = [...present.layers, action.layer];
      return {
        ...state,
        ...pushHistory(state, {
          ...present,
          layers,
          selectedIds: action.select === false ? present.selectedIds : [action.layer.id],
        }),
      };
    }
    case 'DELETE_SELECTED': {
      const layers = present.layers.filter((layer) => !present.selectedIds.includes(layer.id));
      return { ...state, ...pushHistory(state, { ...present, layers, selectedIds: [] }) };
    }
    case 'DUPLICATE_SELECTED': {
      const copies: EditorLayer[] = [];
      let z = nextZ(present.layers);
      for (const layer of present.layers) {
        if (!present.selectedIds.includes(layer.id)) continue;
        const clone = JSON.parse(JSON.stringify(layer)) as EditorLayer;
        copies.push({
          ...clone,
          id: createId(layer.type),
          x: layer.x + 18,
          y: layer.y + 18,
          zIndex: z++,
        });
      }
      return {
        ...state,
        ...pushHistory(state, {
          ...present,
          layers: [...present.layers, ...copies],
          selectedIds: copies.map((layer) => layer.id),
        }),
      };
    }
    case 'REORDER': {
      const selected = present.layers.filter((layer) => present.selectedIds.includes(layer.id));
      if (!selected.length) return state;
      const ordered = sortLayers(present.layers);
      const ids = new Set(present.selectedIds);
      let next = ordered;
      if (action.mode === 'front') {
        const others = ordered.filter((layer) => !ids.has(layer.id));
        next = [...others, ...ordered.filter((layer) => ids.has(layer.id))];
      } else if (action.mode === 'back') {
        const others = ordered.filter((layer) => !ids.has(layer.id));
        next = [...ordered.filter((layer) => ids.has(layer.id)), ...others];
      } else if (action.mode === 'forward') {
        next = [...ordered];
        for (let i = next.length - 2; i >= 0; i -= 1) {
          if (ids.has(next[i].id) && !ids.has(next[i + 1].id)) {
            [next[i], next[i + 1]] = [next[i + 1], next[i]];
          }
        }
      } else {
        next = [...ordered];
        for (let i = 1; i < next.length; i += 1) {
          if (ids.has(next[i].id) && !ids.has(next[i - 1].id)) {
            [next[i], next[i - 1]] = [next[i - 1], next[i]];
          }
        }
      }
      return {
        ...state,
        ...pushHistory(state, {
          ...present,
          layers: next.map((layer, index) => ({ ...layer, zIndex: index + 1 })),
        }),
      };
    }
    case 'TOGGLE_LOCK': {
      const layers = present.layers.map((layer) =>
        present.selectedIds.includes(layer.id) ? { ...layer, locked: !layer.locked } : layer,
      );
      return { ...state, ...pushHistory(state, { ...present, layers }) };
    }
    case 'TOGGLE_HIDE': {
      const layers = present.layers.map((layer) =>
        present.selectedIds.includes(layer.id) ? { ...layer, hidden: !layer.hidden } : layer,
      );
      return { ...state, ...pushHistory(state, { ...present, layers }) };
    }
    case 'SET_BG':
      return { ...state, ...pushHistory(state, { ...present, backgroundColor: action.color }) };
    case 'RESET_TRANSFORMS': {
      const layers = present.layers.map((layer) =>
        present.selectedIds.includes(layer.id)
          ? { ...layer, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1 }
          : layer,
      );
      return { ...state, ...pushHistory(state, { ...present, layers }) };
    }
    default:
      return state;
  }
}

export function EditorProvider({
  children,
  title,
  initialImage,
}: {
  children: ReactNode;
  title: string;
  initialImage?: number | string | ImageSourcePropType;
}) {
  const initial = useMemo(() => {
    const project = createEmptyProject(title);
    if (initialImage != null) {
      const resolved = resolveImageSource(initialImage);
      const fitted = fitContain(resolved.width, resolved.height, project.canvasWidth, project.canvasHeight, 24);
      const layer: ImageLayer = {
        id: createId('image'),
        type: 'image',
        uri: resolved.uri,
        x: fitted.x,
        y: fitted.y,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        locked: false,
        hidden: false,
        zIndex: 1,
        flipH: false,
        flipV: false,
        keepAspect: true,
        filters: { ...DEFAULT_FILTERS },
      };
      project.layers = [layer];
      project.selectedIds = [layer.id];
    }
    return project;
  }, [initialImage, title]);

  const [state, dispatch] = useReducer(reducer, {
    past: [],
    present: initial,
    future: [],
    tool: 'text' as EditorTool,
  });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const shouldRestore = await AsyncStorage.getItem(RESTORE_FLAG);
        if (shouldRestore === '1') {
          await AsyncStorage.removeItem(RESTORE_FLAG);
          const raw = await AsyncStorage.getItem(STORAGE_KEY);
          if (raw && !cancelled) {
            const saved = JSON.parse(raw) as EditorProject;
            if (saved?.title === title && Array.isArray(saved.layers)) {
              dispatch({ type: 'REPLACE', project: saved, pushHistory: false });
            }
          }
        }
      } catch {
        // Ignore corrupt local drafts.
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [title]);

  const selected = useMemo(
    () => state.present.layers.filter((layer) => state.present.selectedIds.includes(layer.id)),
    [state.present.layers, state.present.selectedIds],
  );

  const addImageFromUri = useCallback(
    (uri: string | number, naturalWidth: number, naturalHeight: number) => {
      const fitted = fitContain(naturalWidth, naturalHeight, state.present.canvasWidth, state.present.canvasHeight, 40);
      const layer: ImageLayer = {
        id: createId('image'),
        type: 'image',
        uri,
        x: fitted.x,
        y: fitted.y,
        width: fitted.width,
        height: fitted.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        locked: false,
        hidden: false,
        zIndex: nextZ(state.present.layers),
        flipH: false,
        flipV: false,
        keepAspect: true,
        filters: { ...DEFAULT_FILTERS },
      };
      dispatch({ type: 'ADD_LAYER', layer });
    },
    [state.present.canvasHeight, state.present.canvasWidth, state.present.layers],
  );

  const addTemplateImage = useCallback(
    (source: ImageSourcePropType | string | number) => {
      const resolved = resolveImageSource(source);
      addImageFromUri(resolved.uri, resolved.width, resolved.height);
    },
    [addImageFromUri],
  );

  const addText = useCallback(
    (text = 'Your text here') => {
      const layer: TextLayer = {
        id: createId('text'),
        type: 'text',
        text,
        x: state.present.canvasWidth * 0.15,
        y: state.present.canvasHeight * 0.72,
        width: state.present.canvasWidth * 0.7,
        height: 80,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        locked: false,
        hidden: false,
        zIndex: nextZ(state.present.layers),
        fontFamily: 'Poppins_700Bold',
        fontSize: 42,
        fontWeight: '700',
        italic: false,
        underline: false,
        strikethrough: false,
        letterSpacing: 0,
        lineHeight: 50,
        align: 'center',
        textCase: 'none',
        color: '#FFFFFF',
        backgroundColor: 'transparent',
        padding: 4,
        borderRadius: 0,
        shadow: true,
        outline: false,
        outlineColor: '#000000',
      };
      dispatch({ type: 'ADD_LAYER', layer });
      dispatch({ type: 'SET_TOOL', tool: 'text' });
    },
    [state.present.canvasHeight, state.present.canvasWidth, state.present.layers],
  );

  const addSticker = useCallback(
    (content: string, asEmoji = false) => {
      dispatch({
        type: 'ADD_LAYER',
        layer: {
          id: createId(asEmoji ? 'emoji' : 'sticker'),
          type: asEmoji ? 'emoji' : 'sticker',
          content,
          x: state.present.canvasWidth * 0.4,
          y: state.present.canvasHeight * 0.2,
          width: 120,
          height: 120,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          locked: false,
          hidden: false,
          zIndex: nextZ(state.present.layers),
        },
      });
    },
    [state.present.canvasHeight, state.present.canvasWidth, state.present.layers],
  );

  const addShape = useCallback(
    (shape: 'rectangle' | 'circle' | 'triangle' | 'star') => {
      dispatch({
        type: 'ADD_LAYER',
        layer: {
          id: createId('shape'),
          type: 'shape',
          shape,
          fill: '#F58220',
          stroke: '#01111E',
          strokeWidth: 2,
          x: state.present.canvasWidth * 0.3,
          y: state.present.canvasHeight * 0.3,
          width: 220,
          height: 220,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          locked: false,
          hidden: false,
          zIndex: nextZ(state.present.layers),
        },
      });
    },
    [state.present.canvasHeight, state.present.canvasWidth, state.present.layers],
  );

  const persist = useCallback(async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state.present));
  }, [state.present]);

  const markRestoreOnNextMount = useCallback(async () => {
    await persist();
    await AsyncStorage.setItem(RESTORE_FLAG, '1');
  }, [persist]);

  const select = useCallback((ids: string[]) => {
    dispatch({ type: 'SELECT', ids });
  }, []);

  const setTool = useCallback((tool: EditorTool) => {
    dispatch({ type: 'SET_TOOL', tool });
  }, []);

  const updateLayer = useCallback(
    (id: string, patch: Partial<EditorLayer>, pushHistory = true) => {
      dispatch({ type: 'UPDATE_LAYER', id, patch, pushHistory });
    },
    [],
  );

  const value: EditorContextValue = {
    project: state.present,
    tool: state.tool,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    selected,
    hydrated,
    dispatch,
    undo: () => dispatch({ type: 'UNDO' }),
    redo: () => dispatch({ type: 'REDO' }),
    select,
    setTool,
    updateLayer,
    addImageFromUri,
    addTemplateImage,
    addText,
    addSticker,
    addShape,
    deleteSelected: () => dispatch({ type: 'DELETE_SELECTED' }),
    duplicateSelected: () => dispatch({ type: 'DUPLICATE_SELECTED' }),
    reorderSelected: (mode) => dispatch({ type: 'REORDER', mode }),
    toggleLock: () => dispatch({ type: 'TOGGLE_LOCK' }),
    toggleHide: () => dispatch({ type: 'TOGGLE_HIDE' }),
    setBackground: (color) => dispatch({ type: 'SET_BG', color }),
    resetTransforms: () => dispatch({ type: 'RESET_TRANSFORMS' }),
    persist,
    markRestoreOnNextMount,
  };

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error('useEditor must be used inside EditorProvider');
  return ctx;
}

export { EditorToolContext, createEmptyProject, STORAGE_KEY, RESTORE_FLAG };

export async function clearEditorDraft() {
  await AsyncStorage.multiRemove([STORAGE_KEY, RESTORE_FLAG]);
}
