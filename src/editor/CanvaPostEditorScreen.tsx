import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  InteractionManager,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { EditedPost, LeaderItem } from '@/components/editor-flow';
import { usePinnedDesignTransform } from '@/components/screen-frame';
import { BottomNav, type TemplateItem } from '@/components/template-flow';
import { EditorCanvas } from '@/editor/EditorCanvas';
import { EditorToolbar } from '@/editor/EditorToolbar';
import { ExportCanvas } from '@/editor/ExportCanvas';
import { SavePostModal } from '@/editor/SavePostModal';
import { clearEditorDraft, EditorProvider, useEditor } from '@/editor/store';
import { resolveImageSource } from '@/editor/utils';
import { persistCapturedPng } from '@/utils/persist-captured-image';
import { saveImageToLibrary } from '@/utils/save-image';

const W = 393;
const H = 852;
const BG = '#FCFBFA';

function waitForNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function normalizeCaptureUri(uri: string): string {
  if (Platform.OS !== 'web' && uri && !uri.includes('://') && uri.startsWith('/')) {
    return `file://${uri}`;
  }
  return uri;
}

type ScreenProps = {
  template: TemplateItem;
  initialLeader: LeaderItem | null;
  onBack: () => void;
  onOpenLeaders: () => void;
  onSave: (post: EditedPost) => void;
  onDownloaded: (post: EditedPost) => void;
  onHome: () => void;
  onTemplates: () => void;
  onDownloads: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onRegisterLeaveGuard?: (guard: ((proceed: () => void) => boolean) | null) => void;
};

function EditorChrome(props: ScreenProps) {
  const {
    template,
    initialLeader,
    onBack,
    onOpenLeaders,
    onSave,
    onDownloaded,
    onDownloads,
    onHome,
    onTemplates,
    onCreate,
    onProfile,
    onRegisterLeaveGuard,
  } = props;

  const exportRef = useRef<View>(null);
  const leaderApplied = useRef<string | null>(null);
  const pendingLeave = useRef<(() => void) | null>(null);
  const { transform } = usePinnedDesignTransform();

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isClean, setIsClean] = useState(false);

  const {
    project,
    undo,
    redo,
    resetTransforms,
    addTemplateImage,
    canUndo,
    canRedo,
    persist,
    markRestoreOnNextMount,
    hydrated,
    select,
  } = useEditor();

  const isDirty = canUndo && !isClean;

  useEffect(() => {
    if (!hydrated || !initialLeader) return;
    if (leaderApplied.current === initialLeader.id) return;
    leaderApplied.current = initialLeader.id;
    addTemplateImage(initialLeader.image);
  }, [addTemplateImage, hydrated, initialLeader]);

  /**
   * Capture from the offscreen full-res ExportCanvas (true 1080×1080 layout,
   * no UI scale transform) so gallery / WhatsApp keep sharp pixels.
   */
  const capturePost = async (): Promise<EditedPost> => {
    const fallback = resolveImageSource(template.previewImage ?? template.image).uri;
    const fallbackUri = typeof fallback === 'string' ? fallback : String(fallback);
    await persist();

    // Hide selection chrome so borders/handles never appear in the export
    select([]);
    await new Promise<void>((resolve) => {
      InteractionManager.runAfterInteractions(() => resolve());
    });
    await waitForNextFrame();

    if (!exportRef.current) {
      return {
        id: `edited-${Date.now()}`,
        title: `${template.title}-Edited`,
        uri: fallbackUri,
        template,
      };
    }

    const ratio = PixelRatio.get() || 1;
    // view-shot width/height are in density-independent pixels;
    // target physical size = canvas size (e.g. 1080×1080).
    const captureW = project.canvasWidth / ratio;
    const captureH = project.canvasHeight / ratio;

    let uri = await captureRef(exportRef, {
      format: 'png',
      quality: 1,
      width: captureW,
      height: captureH,
      result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
    });
    uri = normalizeCaptureUri(uri);
    uri = await persistCapturedPng(uri, `bjp-${template.id || 'post'}`);

    return {
      id: `edited-${Date.now()}`,
      title: `${template.title}-Edited`,
      uri,
      template,
    };
  };

  const save = async () => {
    try {
      const post = await capturePost();
      setIsClean(true);
      onSave(post);
    } catch {
      Alert.alert('Unable to save', 'Please try saving the post again.');
    }
  };

  const download = async () => {
    try {
      const post = await capturePost();
      if (!post.uri) {
        Alert.alert('Download failed', 'Could not capture the edited post. Please try again.');
        return;
      }
      const saved = await saveImageToLibrary(post.uri);
      if (!saved) {
        Alert.alert(
          'Gallery permission required',
          'Allow photo access in Settings so BJP Karyakarta can save posts to your gallery.',
        );
        return;
      }
      setIsClean(true);
      onDownloaded(post);
      Alert.alert('Downloaded', 'Your post was saved to the gallery.');
      onDownloads();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The edited post could not be downloaded.';
      Alert.alert('Download failed', message);
    }
  };

  const requestLeave = useCallback(
    (proceed: () => void) => {
      if (showSaveModal) {
        setShowSaveModal(false);
        pendingLeave.current = null;
        return true;
      }
      if (!isDirty) {
        proceed();
        return true;
      }
      pendingLeave.current = proceed;
      setShowSaveModal(true);
      return true;
    },
    [isDirty, showSaveModal],
  );

  useEffect(() => {
    onRegisterLeaveGuard?.(requestLeave);
    return () => onRegisterLeaveGuard?.(null);
  }, [onRegisterLeaveGuard, requestLeave]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if ((next === 'background' || next === 'inactive') && isDirty) {
        void persist();
      }
    });
    return () => sub.remove();
  }, [isDirty, persist]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof globalThis.window === 'undefined' || !isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    globalThis.window.addEventListener('beforeunload', handler);
    return () => globalThis.window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const closeModal = () => {
    setShowSaveModal(false);
    pendingLeave.current = null;
  };

  const onDiscard = async () => {
    const leave = pendingLeave.current;
    setShowSaveModal(false);
    pendingLeave.current = null;
    setIsClean(true);
    await clearEditorDraft();
    leave?.();
  };

  const onModalSave = async () => {
    try {
      setSaving(true);
      const post = await capturePost();
      setIsClean(true);
      setShowSaveModal(false);
      pendingLeave.current = null;
      onSave(post);
    } catch {
      Alert.alert('Unable to save', 'Please try saving the post again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.viewport}>
      <View style={[styles.canvas, { transform }]}>
        <Pressable onPress={() => requestLeave(onBack)} style={styles.editorMenu}>
          <Text style={styles.editorMenuText}>☰</Text>
        </Pressable>
        <Text style={styles.editorTitle}>Templates</Text>
        <Text style={styles.editorPath}>Templates / {template.title}</Text>
        <View style={styles.historyButtons}>
          <Pressable disabled={!canUndo} hitSlop={8} onPress={undo}>
            <Text style={[styles.historyIcon, !canUndo && styles.disabled]}>↶</Text>
          </Pressable>
          <Pressable disabled={!canRedo} hitSlop={8} onPress={redo}>
            <Text style={[styles.historyIcon, !canRedo && styles.disabled]}>↷</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={resetTransforms}>
            <Text style={styles.historyIcon}>⟳</Text>
          </Pressable>
          <Pressable accessibilityLabel="Save and preview edit" hitSlop={8} onPress={save}>
            <Text style={styles.saveIcon}>✓</Text>
          </Pressable>
          <Pressable accessibilityLabel="Download edited post" hitSlop={8} onPress={download}>
            <Image
              source={require('../../assets/images/editor/download-icon.png')}
              style={styles.downloadIcon}
            />
          </Pressable>
        </View>

        <View style={styles.compositionSlot}>
          <EditorCanvas displayHeight={326} displayWidth={332} />
        </View>

        <View style={styles.toolbarSlot}>
          <EditorToolbar
            onOpenLeaders={() => {
              void markRestoreOnNextMount().finally(() => onOpenLeaders());
            }}
          />
        </View>

        <BottomNav
          active="templates"
          onCreate={() => requestLeave(onCreate)}
          onDownloads={() => requestLeave(onDownloads)}
          onHome={() => requestLeave(onHome)}
          onProfile={() => requestLeave(onProfile)}
          onTemplates={() => requestLeave(onTemplates)}
        />
      </View>

      {/* Outside scaled UI — full 1080×1080 pixels for sharp gallery/WhatsApp export */}
      <View pointerEvents="none" style={styles.exportHost} collapsable={false}>
        <ExportCanvas ref={exportRef} />
      </View>

      <SavePostModal
        onCancel={closeModal}
        onDiscard={onDiscard}
        onSave={onModalSave}
        saving={saving}
        visible={showSaveModal}
      />
    </View>
  );
}

export function CanvaPostEditorScreen(props: ScreenProps) {
  const initialImage = props.template.previewImage ?? props.template.image;

  return (
    <EditorProvider initialImage={initialImage} title={props.template.title}>
      <EditorChrome {...props} />
    </EditorProvider>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  canvas: { width: W, height: H, backgroundColor: BG, overflow: 'visible' },
  editorMenu: {
    position: 'absolute',
    left: 30,
    top: 60,
    width: 20,
    height: 25,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  editorMenuText: { fontSize: 22, lineHeight: 24, color: '#01111E' },
  editorTitle: {
    position: 'absolute',
    left: 56,
    top: 64,
    color: '#FF6F00',
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 24,
  },
  editorPath: {
    position: 'absolute',
    left: 56,
    top: 88,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 8,
    lineHeight: 12,
  },
  historyButtons: {
    position: 'absolute',
    right: 30,
    top: 64,
    flexDirection: 'row',
    gap: 14,
    zIndex: 5,
  },
  historyIcon: { fontSize: 16, lineHeight: 20, color: '#01111E' },
  disabled: { opacity: 0.35 },
  saveIcon: { color: '#138808', fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 20 },
  downloadIcon: { width: 18, height: 18, resizeMode: 'contain' },
  compositionSlot: {
    position: 'absolute',
    left: 31,
    top: 126,
    width: 332,
    height: 326,
    borderRadius: 10,
    overflow: 'visible',
    backgroundColor: '#E8E8E8',
    zIndex: 2,
  },
  exportHost: {
    position: 'absolute',
    left: 0,
    top: 0,
    // Keep barely visible so Android still composites the view for capture
    opacity: 0.01,
    zIndex: -10,
  },
  toolbarSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 462,
    bottom: 70,
  },
});
