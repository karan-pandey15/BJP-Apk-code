import { memo, useCallback, useEffect, useMemo } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { HANDLE_SIZE, MIN_LAYER_SIZE, ROTATION_HANDLE_OFFSET } from '@/editor/constants';
import type { EditorLayer, ImageLayer, ShapeLayer, StickerLayer, TextLayer } from '@/editor/types';
import { applyTextCase, clamp } from '@/editor/utils';

type Props = {
  layer: EditorLayer;
  selected: boolean;
  canvasScale: number;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<EditorLayer>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
};

const MAX_SIZE = 2400;

export function LayerContent({ layer }: { layer: EditorLayer }) {
  if (layer.hidden) return null;

  if (layer.type === 'image') {
    const image = layer as ImageLayer;
    const source = typeof image.uri === 'number' ? image.uri : { uri: String(image.uri) };
    return (
      <View pointerEvents="none" style={styles.fill}>
        <Image
          source={source}
          style={[
            styles.fill,
            {
              opacity: image.opacity,
              transform: [{ scaleX: image.flipH ? -1 : 1 }, { scaleY: image.flipV ? -1 : 1 }],
            },
          ]}
          resizeMode="contain"
          // Prefer higher-quality resampling when scaling for export
          {...(Platform.OS === 'android' ? { resizeMethod: 'resize' as const } : null)}
        />
      </View>
    );
  }

  if (layer.type === 'text') {
    const text = layer as TextLayer;
    const display = applyTextCase(text.text, text.textCase);
    return (
      <View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            opacity: text.opacity,
            backgroundColor: text.backgroundColor === 'transparent' ? undefined : text.backgroundColor,
            padding: text.padding,
            borderRadius: text.borderRadius,
            justifyContent: 'center',
          },
        ]}>
        <Text
          style={{
            color: text.color,
            fontFamily: text.fontFamily,
            fontSize: text.fontSize,
            fontStyle: text.italic ? 'italic' : 'normal',
            fontWeight: text.fontWeight,
            letterSpacing: text.letterSpacing,
            lineHeight: text.lineHeight,
            textAlign: text.align,
            textDecorationLine: text.underline
              ? 'underline'
              : text.strikethrough
                ? 'line-through'
                : 'none',
            textShadowColor: text.shadow ? 'rgba(0,0,0,0.45)' : 'transparent',
            textShadowOffset: { width: 1, height: 1 },
            textShadowRadius: text.shadow ? 3 : 0,
          }}>
          {display}
        </Text>
      </View>
    );
  }

  if (layer.type === 'sticker' || layer.type === 'emoji') {
    const sticker = layer as StickerLayer;
    return (
      <View pointerEvents="none" style={[styles.fill, { opacity: sticker.opacity, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontSize: Math.min(sticker.width, sticker.height) * 0.7 }}>{sticker.content}</Text>
      </View>
    );
  }

  if (layer.type === 'shape') {
    const shape = layer as ShapeLayer;
    const base = {
      width: '100%' as const,
      height: '100%' as const,
      opacity: shape.opacity,
      backgroundColor: shape.fill,
      borderColor: shape.stroke,
      borderWidth: shape.strokeWidth,
    };
    if (shape.shape === 'circle') {
      return <View pointerEvents="none" style={[base, { borderRadius: 999 }]} />;
    }
    if (shape.shape === 'triangle') {
      return (
        <View pointerEvents="none" style={[styles.fill, { opacity: shape.opacity, alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ color: shape.fill, fontSize: Math.min(shape.width, shape.height) * 0.8 }}>▲</Text>
        </View>
      );
    }
    if (shape.shape === 'star') {
      return (
        <View pointerEvents="none" style={[styles.fill, { opacity: shape.opacity, alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ color: shape.fill, fontSize: Math.min(shape.width, shape.height) * 0.8 }}>★</Text>
        </View>
      );
    }
    return <View pointerEvents="none" style={[base, { borderRadius: 8 }]} />;
  }

  return null;
}

function EditableLayerComponent({
  layer,
  selected,
  canvasScale,
  onSelect,
  onChange,
  onDelete,
  onDuplicate,
}: Props) {
  const x = useSharedValue(layer.x);
  const y = useSharedValue(layer.y);
  const width = useSharedValue(layer.width);
  const height = useSharedValue(layer.height);
  const rotation = useSharedValue(layer.rotation);

  // Gesture start snapshots (worklet-safe)
  const startX = useSharedValue(layer.x);
  const startY = useSharedValue(layer.y);
  const startW = useSharedValue(layer.width);
  const startH = useSharedValue(layer.height);
  const startRotation = useSharedValue(layer.rotation);
  const keepAspect = useSharedValue(
    layer.type === 'image' ? (layer as ImageLayer).keepAspect !== false : true,
  );

  useEffect(() => {
    x.value = layer.x;
    y.value = layer.y;
    width.value = Math.max(MIN_LAYER_SIZE, layer.width);
    height.value = Math.max(MIN_LAYER_SIZE, layer.height);
    rotation.value = layer.rotation;
    keepAspect.value = layer.type === 'image' ? (layer as ImageLayer).keepAspect !== false : true;
  }, [
    height,
    keepAspect,
    layer.height,
    layer.rotation,
    layer.type,
    layer.width,
    layer.x,
    layer.y,
    rotation,
    width,
    x,
    y,
    // ImageLayer keepAspect
    (layer as ImageLayer).keepAspect,
  ]);

  const commitTransform = useCallback(
    (patch: Partial<EditorLayer>) => {
      try {
        const safe: Partial<EditorLayer> = { ...patch };
        if (typeof safe.width === 'number') {
          safe.width = clamp(safe.width, MIN_LAYER_SIZE, MAX_SIZE);
        }
        if (typeof safe.height === 'number') {
          safe.height = clamp(safe.height, MIN_LAYER_SIZE, MAX_SIZE);
        }
        if (typeof safe.rotation === 'number' && !Number.isFinite(safe.rotation)) {
          safe.rotation = 0;
        }
        onChange(layer.id, {
          ...safe,
          scaleX: 1,
          scaleY: 1,
        });
      } catch {
        // Never crash the editor from a bad gesture commit
      }
    },
    [layer.id, onChange],
  );

  const selectLayer = useCallback(() => {
    onSelect(layer.id);
  }, [layer.id, onSelect]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!layer.locked)
        .averageTouches(true)
        .maxPointers(1)
        .onBegin(() => {
          'worklet';
          runOnJS(selectLayer)();
          startX.value = x.value;
          startY.value = y.value;
        })
        .onUpdate((event) => {
          'worklet';
          const scale = canvasScale > 0.001 ? canvasScale : 1;
          const nextX = startX.value + event.translationX / scale;
          const nextY = startY.value + event.translationY / scale;
          if (Number.isFinite(nextX)) x.value = nextX;
          if (Number.isFinite(nextY)) y.value = nextY;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitTransform)({ x: x.value, y: y.value });
        }),
    [canvasScale, commitTransform, layer.locked, selectLayer, startX, startY, x, y],
  );

  // Pinch resizes width/height (not transform scale) — avoids crashy scale stacking
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .enabled(!layer.locked)
        .onBegin(() => {
          'worklet';
          runOnJS(selectLayer)();
          startX.value = x.value;
          startY.value = y.value;
          startW.value = Math.max(MIN_LAYER_SIZE, width.value);
          startH.value = Math.max(MIN_LAYER_SIZE, height.value);
        })
        .onUpdate((event) => {
          'worklet';
          const raw = Number.isFinite(event.scale) ? event.scale : 1;
          const s = Math.min(4, Math.max(0.25, raw));
          const nextW = Math.min(MAX_SIZE, Math.max(MIN_LAYER_SIZE, startW.value * s));
          const nextH = Math.min(MAX_SIZE, Math.max(MIN_LAYER_SIZE, startH.value * s));
          const nextX = startX.value + (startW.value - nextW) / 2;
          const nextY = startY.value + (startH.value - nextH) / 2;
          if (!Number.isFinite(nextW) || !Number.isFinite(nextH)) return;
          width.value = nextW;
          height.value = nextH;
          x.value = nextX;
          y.value = nextY;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitTransform)({
            x: x.value,
            y: y.value,
            width: width.value,
            height: height.value,
          });
        }),
    [commitTransform, height, layer.locked, selectLayer, startH, startW, startX, startY, width, x, y],
  );

  const twoFingerRotate = useMemo(
    () =>
      Gesture.Rotation()
        .enabled(!layer.locked)
        .onBegin(() => {
          'worklet';
          runOnJS(selectLayer)();
          startRotation.value = rotation.value;
        })
        .onUpdate((event) => {
          'worklet';
          const next = startRotation.value + (event.rotation * 180) / Math.PI;
          if (Number.isFinite(next)) rotation.value = next;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitTransform)({ rotation: rotation.value });
        }),
    [commitTransform, layer.locked, rotation, selectLayer, startRotation],
  );

  const tap = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(250)
        .onEnd(() => {
          'worklet';
          runOnJS(selectLayer)();
        }),
    [selectLayer],
  );

  const makeCornerGesture = useCallback(
    (corner: 'tl' | 'tr' | 'bl' | 'br') =>
      Gesture.Pan()
        .enabled(!layer.locked && selected)
        .maxPointers(1)
        .hitSlop(12)
        .onBegin(() => {
          'worklet';
          startX.value = x.value;
          startY.value = y.value;
          startW.value = Math.max(MIN_LAYER_SIZE, width.value);
          startH.value = Math.max(MIN_LAYER_SIZE, height.value);
        })
        .onUpdate((event) => {
          'worklet';
          const scale = canvasScale > 0.001 ? canvasScale : 1;
          const dx = event.translationX / scale;
          const dy = event.translationY / scale;
          const aspect = startW.value > 1 ? startH.value / startW.value : 1;

          let nextW = startW.value;
          let nextH = startH.value;
          let nextX = startX.value;
          let nextY = startY.value;

          if (corner === 'br') {
            nextW = startW.value + dx;
            nextH = keepAspect.value ? nextW * aspect : startH.value + dy;
          } else if (corner === 'bl') {
            nextW = startW.value - dx;
            nextH = keepAspect.value ? nextW * aspect : startH.value + dy;
            nextX = startX.value + (startW.value - nextW);
          } else if (corner === 'tr') {
            nextW = startW.value + dx;
            nextH = keepAspect.value ? nextW * aspect : startH.value - dy;
            nextY = startY.value + (startH.value - nextH);
          } else {
            nextW = startW.value - dx;
            nextH = keepAspect.value ? nextW * aspect : startH.value - dy;
            nextX = startX.value + (startW.value - nextW);
            nextY = startY.value + (startH.value - nextH);
          }

          nextW = Math.min(MAX_SIZE, Math.max(MIN_LAYER_SIZE, nextW));
          nextH = Math.min(MAX_SIZE, Math.max(MIN_LAYER_SIZE, nextH));
          if (!Number.isFinite(nextW) || !Number.isFinite(nextH)) return;
          width.value = nextW;
          height.value = nextH;
          x.value = nextX;
          y.value = nextY;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitTransform)({
            x: x.value,
            y: y.value,
            width: width.value,
            height: height.value,
          });
        }),
    [
      canvasScale,
      commitTransform,
      height,
      keepAspect,
      layer.locked,
      selected,
      startH,
      startW,
      startX,
      startY,
      width,
      x,
      y,
    ],
  );

  const tlGesture = useMemo(() => makeCornerGesture('tl'), [makeCornerGesture]);
  const trGesture = useMemo(() => makeCornerGesture('tr'), [makeCornerGesture]);
  const blGesture = useMemo(() => makeCornerGesture('bl'), [makeCornerGesture]);
  const brGesture = useMemo(() => makeCornerGesture('br'), [makeCornerGesture]);

  const rotateHandleGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!layer.locked && selected)
        .maxPointers(1)
        .hitSlop(16)
        .onBegin(() => {
          'worklet';
          startRotation.value = rotation.value;
        })
        .onUpdate((event) => {
          'worklet';
          // Drag the rotate knob left/right (Canva-style control)
          const next = startRotation.value + event.translationX * 0.5;
          if (Number.isFinite(next)) rotation.value = next;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitTransform)({ rotation: rotation.value });
        }),
    [commitTransform, layer.locked, rotation, selected, startRotation],
  );

  const deleteTap = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(300)
        .onEnd(() => {
          'worklet';
          runOnJS(onDelete)();
        }),
    [onDelete],
  );

  const duplicateTap = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(300)
        .onEnd(() => {
          'worklet';
          runOnJS(onDuplicate)();
        }),
    [onDuplicate],
  );

  const composed = useMemo(
    () => Gesture.Simultaneous(Gesture.Exclusive(tap, pan), pinch, twoFingerRotate),
    [pan, pinch, tap, twoFingerRotate],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: x.value,
    top: y.value,
    width: Math.max(MIN_LAYER_SIZE, width.value),
    height: Math.max(MIN_LAYER_SIZE, height.value),
    transform: [{ rotate: `${rotation.value}deg` }],
    zIndex: selected ? layer.zIndex + 1000 : layer.zIndex,
  }));

  if (layer.hidden) return null;

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={animatedStyle}>
        <LayerContent layer={layer} />

        {selected && !layer.locked && (
          <View pointerEvents="box-none" style={styles.selectionBox}>
            {/* Scale chrome back up so handles stay finger-sized on the scaled canvas */}
            {(() => {
              const chromeScale = 1 / Math.max(canvasScale, 0.05);
              return (
                <>
                  <GestureDetector gesture={tlGesture}>
                    <Animated.View style={[styles.handleHit, styles.tlHit, { transform: [{ scale: chromeScale }] }]}>
                      <View style={styles.handle} />
                    </Animated.View>
                  </GestureDetector>
                  <GestureDetector gesture={trGesture}>
                    <Animated.View style={[styles.handleHit, styles.trHit, { transform: [{ scale: chromeScale }] }]}>
                      <View style={styles.handle} />
                    </Animated.View>
                  </GestureDetector>
                  <GestureDetector gesture={blGesture}>
                    <Animated.View style={[styles.handleHit, styles.blHit, { transform: [{ scale: chromeScale }] }]}>
                      <View style={styles.handle} />
                    </Animated.View>
                  </GestureDetector>
                  <GestureDetector gesture={brGesture}>
                    <Animated.View style={[styles.handleHit, styles.brHit, { transform: [{ scale: chromeScale }] }]}>
                      <View style={styles.handle} />
                    </Animated.View>
                  </GestureDetector>

                  <View pointerEvents="none" style={[styles.rotateStem, { transform: [{ scaleY: chromeScale }] }]} />
                  <GestureDetector gesture={rotateHandleGesture}>
                    <Animated.View style={[styles.rotateHandle, { transform: [{ scale: chromeScale }] }]}>
                      <Text style={styles.rotateGlyph}>↻</Text>
                    </Animated.View>
                  </GestureDetector>

                  <GestureDetector gesture={deleteTap}>
                    <Animated.View
                      accessibilityLabel="Delete element"
                      style={[styles.deleteHandle, { transform: [{ scale: chromeScale }] }]}>
                      <Text style={styles.deleteHandleIcon}>×</Text>
                    </Animated.View>
                  </GestureDetector>
                  <GestureDetector gesture={duplicateTap}>
                    <Animated.View
                      accessibilityLabel="Duplicate element"
                      style={[styles.duplicateChip, { transform: [{ scale: chromeScale }] }]}>
                      <Text style={styles.duplicateChipIcon}>⧉</Text>
                    </Animated.View>
                  </GestureDetector>
                </>
              );
            })()}
          </View>
        )}

        {selected && layer.locked && (
          <View style={styles.lockedBadge}>
            <Text style={styles.lockedText}>Locked</Text>
          </View>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

export const EditableLayer = memo(EditableLayerComponent);

const HIT = 28;

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  selectionBox: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: '#F58220',
  },
  handleHit: {
    position: 'absolute',
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  handle: {
    width: HANDLE_SIZE + 4,
    height: HANDLE_SIZE + 4,
    borderRadius: (HANDLE_SIZE + 4) / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F58220',
  },
  tlHit: { left: -HIT / 2, top: -HIT / 2 },
  trHit: { right: -HIT / 2, top: -HIT / 2 },
  blHit: { left: -HIT / 2, bottom: -HIT / 2 },
  brHit: { right: -HIT / 2, bottom: -HIT / 2 },
  rotateStem: {
    position: 'absolute',
    left: '50%',
    marginLeft: -1,
    top: -ROTATION_HANDLE_OFFSET + 8,
    width: 2,
    height: ROTATION_HANDLE_OFFSET - 12,
    backgroundColor: '#F58220',
  },
  rotateHandle: {
    position: 'absolute',
    left: '50%',
    marginLeft: -16,
    top: -ROTATION_HANDLE_OFFSET - 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F58220',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    zIndex: 22,
    elevation: 4,
  },
  rotateGlyph: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  deleteHandle: {
    position: 'absolute',
    right: -14,
    top: -14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF383C',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
    elevation: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  deleteHandleIcon: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24,
    marginTop: -1,
  },
  duplicateChip: {
    position: 'absolute',
    left: -14,
    top: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#01111E',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
    elevation: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  duplicateChipIcon: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  lockedBadge: {
    position: 'absolute',
    left: 6,
    top: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lockedText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
});
