import { forwardRef, memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LayerContent } from '@/editor/EditableLayer';
import { useEditor } from '@/editor/store';

/**
 * Full-resolution, non-interactive composition used only for capture/export.
 * Kept at true canvas size (e.g. 1080×1080) with NO scale transform so
 * gallery / WhatsApp exports stay sharp.
 */
export const ExportCanvas = memo(
  forwardRef<View>(function ExportCanvas(_props, ref) {
    const { project } = useEditor();
    const layers = useMemo(
      () =>
        [...project.layers]
          .filter((layer) => !layer.hidden)
          .sort((a, b) => a.zIndex - b.zIndex),
      [project.layers],
    );

    return (
      <View
        ref={ref}
        collapsable={false}
        style={[
          styles.canvas,
          {
            width: project.canvasWidth,
            height: project.canvasHeight,
            backgroundColor: project.backgroundColor,
          },
        ]}>
        {layers.map((layer) => (
          <View
            key={layer.id}
            collapsable={false}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: layer.x,
              top: layer.y,
              width: layer.width,
              height: layer.height,
              transform: [{ rotate: `${layer.rotation}deg` }],
              zIndex: layer.zIndex,
            }}>
            <LayerContent layer={layer} />
          </View>
        ))}
      </View>
    );
  }),
);

const styles = StyleSheet.create({
  canvas: {
    overflow: 'hidden',
  },
});
