/**
 * Canva-style Video Editor
 * - Play / clip (trim in–out)
 * - Add text, images, leaders, stickers, shapes (same tools as post editor)
 * - Save: one composed video (trim + burned-in edits) — never a separate overlay image
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { EditorToolbar } from '@/editor/EditorToolbar';
import { OverlayExportCanvas } from '@/editor/OverlayExportCanvas';
import { EditorProvider, useEditor } from '@/editor/store';
import { VideoEditorCanvas } from '@/editor/VideoEditorCanvas';
import { VideoTrimBar } from '@/editor/VideoTrimBar';
import { persistCapturedPng } from '@/utils/persist-captured-image';
import { exportEditedVideo } from '@/utils/export-edited-video';
import { saveVideoToLibrary } from '@/utils/save-video';

const W = 393;
const H = 852;
const BG = '#FCFBFA';
const ORANGE = '#FF6F00';
const PREVIEW = 332;

export type EditedVideo = EditedPost & {
  kind: 'video';
  overlayUri?: string;
  trimStart: number;
  trimEnd: number;
  duration: number;
};

type ScreenProps = {
  videoUri: string;
  template: TemplateItem;
  initialLeader: LeaderItem | null;
  onBack: () => void;
  onChangeVideo: () => void;
  onOpenLeaders: () => void;
  onSave: (video: EditedVideo) => void;
  onDownloaded: (video: EditedVideo) => void;
  onHome: () => void;
  onTemplates: () => void;
  onDownloads: () => void;
  onCreate: () => void;
  onProfile: () => void;
};

function waitForNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function VideoEditorChrome(props: ScreenProps) {
  const {
    videoUri,
    template,
    initialLeader,
    onBack,
    onChangeVideo,
    onOpenLeaders,
    onSave,
    onDownloaded,
    onDownloads,
    onHome,
    onTemplates,
    onCreate,
    onProfile,
  } = props;

  const { transform } = usePinnedDesignTransform();
  const overlayRef = useRef<View>(null);
  const leaderApplied = useRef<string | null>(null);

  const [duration, setDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(5);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [panel, setPanel] = useState<'edit' | 'clip'>('edit');
  const [saving, setSaving] = useState(false);
  const [seekToken, setSeekToken] = useState(0);

  const {
    canUndo,
    canRedo,
    undo,
    redo,
    resetTransforms,
    addTemplateImage,
    hydrated,
    select,
    persist,
    project,
    markRestoreOnNextMount,
  } = useEditor();

  useEffect(() => {
    if (!hydrated || !initialLeader) return;
    if (leaderApplied.current === initialLeader.id) return;
    leaderApplied.current = initialLeader.id;
    addTemplateImage(initialLeader.image);
  }, [addTemplateImage, hydrated, initialLeader]);

  // Video is the base canvas — do not auto-add template posters or clear selection in a loop.

  useEffect(() => {
    if (!(duration > 0)) return;
    if (trimEnd <= trimStart) {
      setTrimEnd(Math.max(duration, trimStart + 0.5));
      return;
    }
    if (trimEnd > duration + 0.05) {
      setTrimEnd(duration);
    }
  }, [duration, trimEnd, trimStart]);

  const onDuration = useCallback((d: number) => {
    if (!(d > 0)) return;
    const safe = Math.round(d * 100) / 100;
    setDuration((prev) => (Math.abs(prev - safe) < 0.05 ? prev : safe));
    setTrimEnd((prev) => (prev <= 0.5 || prev > safe + 0.05 ? safe : prev));
  }, []);

  const onTime = useCallback((t: number) => {
    setCurrentTime((prev) => (Math.abs(prev - t) < 0.05 ? prev : t));
  }, []);

  const openLeaders = () => {
    void markRestoreOnNextMount().finally(() => onOpenLeaders());
  };

  const addTemplateFrame = () => {
    addTemplateImage(template.previewImage ?? template.image);
  };

  /** Native only — PNG overlay for media-engine. Web draws layers directly. */
  const captureOverlayPng = async (): Promise<string | null> => {
    if (Platform.OS === 'web') return null;
    const visible = project.layers.filter((layer) => !layer.hidden);
    if (!visible.length) return null;

    select([]);
    await persist();
    await waitForNextFrame();
    await waitForNextFrame();
    if (!overlayRef.current) return null;

    try {
      const ratio = PixelRatio.get() || 1;
      const raw = await captureRef(overlayRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: project.canvasWidth / ratio,
        height: project.canvasHeight / ratio,
      });
      return persistCapturedPng(raw, 'bjp-video-overlay');
    } catch {
      return null;
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const end = trimEnd || duration || 0;
      const start = trimStart;
      const clipEnd = end > start ? end : start + 0.5;
      const visibleLayers = project.layers.filter((layer) => !layer.hidden);

      // Native burns a transparent PNG; web receives layer JSON (no image download).
      const overlayUri =
        Platform.OS === 'web' ? null : await captureOverlayPng();

      if (Platform.OS !== 'web' && visibleLayers.length > 0 && !overlayUri) {
        throw new Error('Could not capture your text/images for the video. Please try again.');
      }

      const exported = await exportEditedVideo({
        videoUri,
        overlayPngUri: overlayUri,
        layers: visibleLayers,
        trimStart: start,
        trimEnd: clipEnd,
        width: project.canvasWidth,
        height: project.canvasHeight,
        quality: 'high',
      });

      // Never save an overlay PNG / image — only the composed video file.
      if (
        exported.uri.startsWith('data:image') ||
        /\.(png|jpe?g|gif|webp)(\?|$)/i.test(exported.uri)
      ) {
        throw new Error('Export produced an image instead of a video. Please try again.');
      }

      const fileName = `bjp-edited-video-${Date.now()}.${exported.ext}`;
      const videoOk = await saveVideoToLibrary(exported.uri, fileName);

      const result: EditedVideo = {
        id: `video-${Date.now()}`,
        title: template.title || 'Edited Video',
        uri: exported.uri,
        template,
        kind: 'video',
        // Thumbnail only in-app — not written to gallery as a separate download
        overlayUri: overlayUri ?? undefined,
        trimStart: start,
        trimEnd: clipEnd,
        duration: Math.max(0.5, clipEnd - start),
      };

      onDownloaded(result);
      onSave(result);

      Alert.alert(
        videoOk ? 'Edited video saved' : 'Export ready',
        videoOk
          ? 'Your edited video (with clip + text/images) was saved as a single video file.'
          : 'Allow media access to save the edited video to your gallery.',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert('Unable to save edited video', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.viewport}>
      <View style={[styles.canvas, { transform }]}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Video Editing</Text>
        <Text style={styles.path}>Templates / {template.title}</Text>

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
          <Pressable accessibilityLabel="Save video" hitSlop={8} disabled={saving} onPress={handleSave}>
            {saving ? (
              <ActivityIndicator color="#138808" size="small" />
            ) : (
              <Text style={styles.saveIcon}>✓</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.compositionSlot}>
          <VideoEditorCanvas
            key={`${videoUri}-${seekToken}`}
            displayHeight={PREVIEW}
            displayWidth={PREVIEW}
            onDuration={onDuration}
            onTime={onTime}
            playing={playing}
            trimEnd={trimEnd || Math.max(duration, 0.5)}
            trimStart={trimStart}
            videoUri={videoUri}
          />
        </View>

        <View style={styles.modeRow}>
          <Pressable
            onPress={() => setPanel('edit')}
            style={[styles.modeChip, panel === 'edit' && styles.modeChipActive]}>
            <Text style={[styles.modeText, panel === 'edit' && styles.modeTextActive]}>Edit</Text>
          </Pressable>
          <Pressable
            onPress={() => setPanel('clip')}
            style={[styles.modeChip, panel === 'clip' && styles.modeChipActive]}>
            <Text style={[styles.modeText, panel === 'clip' && styles.modeTextActive]}>Clip</Text>
          </Pressable>
          <Pressable onPress={onChangeVideo} style={styles.modeChip}>
            <Text style={styles.modeText}>Change Video</Text>
          </Pressable>
          <Pressable onPress={addTemplateFrame} style={styles.modeChip}>
            <Text style={styles.modeText}>+ Frame</Text>
          </Pressable>
        </View>

        <View style={styles.toolSlot}>
          {panel === 'clip' ? (
            <VideoTrimBar
              currentTime={currentTime}
              duration={duration || trimEnd || 1}
              onChangeEnd={setTrimEnd}
              onChangeStart={setTrimStart}
              onSeekStart={() => setSeekToken((n) => n + 1)}
              onTogglePlay={() => setPlaying((p) => !p)}
              playing={playing}
              trimEnd={trimEnd || duration || 1}
              trimStart={trimStart}
            />
          ) : (
            <EditorToolbar onOpenLeaders={openLeaders} />
          )}
        </View>

        <BottomNav
          active="create"
          onCreate={onCreate}
          onDownloads={onDownloads}
          onHome={onHome}
          onProfile={onProfile}
          onTemplates={onTemplates}
        />
      </View>

      {/* Offscreen HD overlay for native burn-in (kept opaque so capture is not blank) */}
      {Platform.OS !== 'web' ? (
        <View pointerEvents="none" style={styles.exportHost} collapsable={false}>
          <OverlayExportCanvas ref={overlayRef} />
        </View>
      ) : null}
    </View>
  );
}

export function CanvaVideoEditorScreen(props: ScreenProps) {
  return (
    <EditorProvider title={`Video · ${props.template.title}`}>
      <VideoEditorChrome {...props} />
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
  backBtn: {
    position: 'absolute',
    left: 16,
    top: 56,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  backIcon: { fontSize: 28, lineHeight: 30, color: '#01111E', fontFamily: 'Inter_700Bold' },
  title: {
    position: 'absolute',
    left: 56,
    top: 58,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 24,
  },
  path: {
    position: 'absolute',
    left: 56,
    top: 82,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 8,
    lineHeight: 12,
  },
  historyButtons: {
    position: 'absolute',
    right: 24,
    top: 58,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    zIndex: 5,
  },
  historyIcon: { fontSize: 16, lineHeight: 20, color: '#01111E' },
  disabled: { opacity: 0.35 },
  saveIcon: { color: '#138808', fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 20 },
  compositionSlot: {
    position: 'absolute',
    left: (W - PREVIEW) / 2,
    top: 110,
    width: PREVIEW,
    height: PREVIEW,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  modeRow: {
    position: 'absolute',
    left: 30,
    top: 452,
    width: 333,
    flexDirection: 'row',
    gap: 8,
  },
  modeChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DED8E1',
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  modeText: { fontFamily: 'Inter_700Bold', fontSize: 10, color: '#6B7280' },
  modeTextActive: { color: '#FFF' },
  toolSlot: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 490,
    bottom: 70,
  },
  exportHost: {
    position: 'absolute',
    left: -12000,
    top: 0,
    opacity: 1,
    zIndex: -10,
  },
});
