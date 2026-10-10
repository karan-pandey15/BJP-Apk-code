import { memo, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { EditableLayer } from '@/editor/EditableLayer';
import { useEditor } from '@/editor/store';

type Props = {
  displayWidth: number;
  displayHeight: number;
};

/** Interactive editor preview (scaled down to fit the UI slot). */
export const EditorCanvas = memo(function EditorCanvas({ displayWidth, displayHeight }: Props) {
  const { project, select, setTool, updateLayer, deleteSelected, duplicateSelected } = useEditor();
  const canvasScale = displayWidth / Math.max(project.canvasWidth, 1);
  const originFixX = -(project.canvasWidth * (1 - canvasScale)) / 2;
  const originFixY = -(project.canvasHeight * (1 - canvasScale)) / 2;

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
      // Open the matching toolbar so selected text/images are immediately editable
      if (layer.type === 'text') setTool('text');
      else if (layer.type === 'image') setTool('image');
      else if (layer.type === 'sticker' || layer.type === 'emoji') setTool('sticker');
      else if (layer.type === 'shape') setTool('more');
    },
    [project.layers, select, setTool],
  );

  return (
    <View
      style={[
        styles.frame,
        {
          width: displayWidth,
          height: displayHeight,
          backgroundColor: project.backgroundColor,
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
        <GestureDetector gesture={backgroundTap}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: project.backgroundColor }]} />
        </GestureDetector>
        {project.showGrid && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {Array.from({ length: 9 }).map((_, i) => (
              <View
                key={`v-${i}`}
                style={[styles.gridLineV, { left: (project.canvasWidth / 10) * (i + 1) }]}
              />
            ))}
            {Array.from({ length: 9 }).map((_, i) => (
              <View
                key={`h-${i}`}
                style={[styles.gridLineH, { top: (project.canvasHeight / 10) * (i + 1) }]}
              />
            ))}
          </View>
        )}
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
  // Visible overflow so Canva-style Delete / rotate handles aren't clipped
  frame: {
    overflow: 'visible',
    borderRadius: 10,
    alignSelf: 'center',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(245,130,32,0.25)',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(245,130,32,0.25)',
  },
});
