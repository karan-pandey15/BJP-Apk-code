import { forwardRef, memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LayerContent } from '@/editor/EditableLayer';
import { useEditor } from '@/editor/store';

/**
 * Transparent full-res overlay stack for exporting text/images/stickers
 * (no solid background — video stays underneath when composited).
 */
export const OverlayExportCanvas = memo(
  forwardRef<View>(function OverlayExportCanvas(_props, ref) {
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
            backgroundColor: 'transparent',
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
