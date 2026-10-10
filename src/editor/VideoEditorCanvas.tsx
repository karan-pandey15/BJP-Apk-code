import { createElement, memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useVideoPlayer, VideoView } from 'expo-video';

import { EditableLayer } from '@/editor/EditableLayer';
import { useEditor } from '@/editor/store';

type Props = {
  videoUri: string;
  displayWidth: number;
  displayHeight: number;
  trimStart: number;
  trimEnd: number;
  playing: boolean;
  onDuration: (duration: number) => void;
  onTime: (time: number) => void;
};

type HtmlVideo = HTMLVideoElement & { src: string };

function useOverlayLayers() {
  const { project, select, setTool, updateLayer, deleteSelected, duplicateSelected } = useEditor();
  const layers = useMemo(
    () => [...project.layers].sort((a, b) => a.zIndex - b.zIndex),
    [project.layers],
  );
  const backgroundTap = useMemo(
    () =>
      Gesture.Tap().onEnd(() => {
        runOnJS(select)([]);
      }),
    [select],
  );
  const onSelectLayer = useCallback(
    (id: string) => {
      select([id]);
      const layer = project.layers.find((item) => item.id === id);
      if (!layer) return;
      if (layer.type === 'text') setTool('text');
      else if (layer.type === 'image') setTool('image');
      else if (layer.type === 'sticker' || layer.type === 'emoji') setTool('sticker');
      else if (layer.type === 'shape') setTool('more');
    },
    [project.layers, select, setTool],
  );
  return {
    project,
    layers,
    backgroundTap,
    onSelectLayer,
    updateLayer,
    deleteSelected,
    duplicateSelected,
  };
}

function WebVideoUnderlay({
  videoUri,
  trimStart,
  trimEnd,
  playing,
  onDuration,
  onTime,
}: Omit<Props, 'displayWidth' | 'displayHeight'>) {
  const videoRef = useRef<HtmlVideo | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const onLoaded = () => {
      if (el.duration && Number.isFinite(el.duration)) onDuration(el.duration);
      el.currentTime = trimStart;
    };
    const onTimeUpdate = () => {
      onTime(el.currentTime);
      if (el.currentTime >= trimEnd - 0.05) {
        el.currentTime = trimStart;
        if (!playing) el.pause();
      } else if (el.currentTime < trimStart) {
        el.currentTime = trimStart;
      }
    };
    el.addEventListener('loadedmetadata', onLoaded);
    el.addEventListener('timeupdate', onTimeUpdate);
    return () => {
      el.removeEventListener('loadedmetadata', onLoaded);
      el.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [onDuration, onTime, playing, trimEnd, trimStart]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [playing]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = trimStart;
  }, [trimStart]);

  return createElement('video', {
    ref: (node: HtmlVideo | null) => {
      videoRef.current = node;
    },
    src: videoUri,
    muted: false,
    playsInline: true,
    style: {
      position: 'absolute',
      left: 0,
      top: 0,
      width: '100%',
      height: '100%',
      objectFit: 'contain',
      backgroundColor: '#111',
    },
  });
}

function NativeVideoUnderlay({
  videoUri,
  trimStart,
  trimEnd,
  playing,
  onDuration,
  onTime,
}: Omit<Props, 'displayWidth' | 'displayHeight'>) {
  const player = useVideoPlayer(videoUri, (p) => {
    p.loop = false;
    p.muted = false;
    p.timeUpdateEventInterval = 0.25;
    p.currentTime = trimStart;
    p.play();
  });

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  useEffect(() => {
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && player.duration > 0) {
        onDuration(player.duration);
      }
    });
    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      onTime(currentTime);
      if (currentTime >= trimEnd - 0.05) {
        player.currentTime = trimStart;
        if (!playing) player.pause();
        else player.play();
      } else if (currentTime < trimStart) {
        player.currentTime = trimStart;
      }
    });
    return () => {
      statusSub.remove();
      timeSub.remove();
    };
  }, [onDuration, onTime, player, playing, trimEnd, trimStart]);

  useEffect(() => {
    player.currentTime = trimStart;
  }, [player, trimStart]);

  return (
    <VideoView
      style={StyleSheet.absoluteFill}
      player={player}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

/**
 * Video underlay + Canva-style editable overlay layers (text, images, stickers…).
 */
export const VideoEditorCanvas = memo(function VideoEditorCanvas({
  videoUri,
  displayWidth,
  displayHeight,
  trimStart,
  trimEnd,
  playing,
  onDuration,
  onTime,
}: Props) {
  const {
    project,
    layers,
    backgroundTap,
    onSelectLayer,
    updateLayer,
    deleteSelected,
    duplicateSelected,
  } = useOverlayLayers();

  const canvasScale = displayWidth / Math.max(project.canvasWidth, 1);
  const originFixX = -(project.canvasWidth * (1 - canvasScale)) / 2;
  const originFixY = -(project.canvasHeight * (1 - canvasScale)) / 2;

  const underlayProps = { videoUri, trimStart, trimEnd, playing, onDuration, onTime };

  return (
    <View
      style={[
        styles.frame,
        {
          width: displayWidth,
          height: displayHeight,
          backgroundColor: '#111',
        },
      ]}>
      <View
        collapsable={false}
        style={{
          width: project.canvasWidth,
          height: project.canvasHeight,
          transform: [
            { translateX: originFixX },
            { translateY: originFixY },
            { scale: canvasScale },
          ],
        }}>
        {Platform.OS === 'web' ? (
          <WebVideoUnderlay {...underlayProps} />
        ) : (
          <NativeVideoUnderlay {...underlayProps} />
        )}

        <GestureDetector gesture={backgroundTap}>
          <View style={StyleSheet.absoluteFill} />
        </GestureDetector>

        {layers.map((layer) => (
          <EditableLayer
            key={layer.id}
            canvasScale={canvasScale}
            layer={layer}
            onChange={updateLayer}
            onDelete={deleteSelected}
            onDuplicate={duplicateSelected}
            onSelect={onSelectLayer}
            selected={project.selectedIds.includes(layer.id)}
          />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: {
    borderRadius: 10,
    overflow: 'hidden',
    alignSelf: 'center',
  },
});
