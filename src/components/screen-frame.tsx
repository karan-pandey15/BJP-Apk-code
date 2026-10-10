import type { PropsWithChildren } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Figma design frame used across app screens */
export const DESIGN_W = 393;
export const DESIGN_H = 852;

/**
 * Scale so the design canvas fits the phone width / height.
 * Uses the full window height (not reduced by bottom inset) so the footer
 * can sit flush against the physical bottom of the screen.
 */
export function useDesignScale(designW = DESIGN_W, designH = DESIGN_H) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availW = Math.max(width - insets.left - insets.right, 1);
  const availH = Math.max(height, 1);
  return Math.min(availW / designW, availH / designH);
}

/**
 * Transform that scales the design canvas and pins its bottom edge to the
 * layout bottom. RN scales from the view center, so we translate down by
 * half the leftover height after scale — otherwise a gap appears under the footer.
 */
export function usePinnedDesignTransform(designW = DESIGN_W, designH = DESIGN_H) {
  const scale = useDesignScale(designW, designH);
  return {
    scale,
    transform: [{ scale }, { translateY: (designH * (1 - scale)) / 2 }],
  };
}

/** Bottom safe-area padding in design-canvas coordinates (for BottomNav). */
export function useDesignBottomInset(designW = DESIGN_W, designH = DESIGN_H) {
  const insets = useSafeAreaInsets();
  const scale = useDesignScale(designW, designH);
  if (scale <= 0) return 0;
  return insets.bottom / scale;
}

type ScreenFrameProps = PropsWithChildren<{
  backgroundColor?: string;
  /**
   * @deprecated No longer shifts the canvas up — that created a bottom gap under the footer.
   * Kept for call-site compatibility.
   */
  offsetStatusBar?: boolean;
  style?: ViewStyle;
}>;

/**
 * Responsive shell: pins a fixed Figma canvas to the bottom of the phone
 * so BottomNav (bottom: 0) always touches the screen edge.
 */
export function ScreenFrame({
  children,
  backgroundColor = '#FCFBFA',
  style,
}: ScreenFrameProps) {
  const { transform } = usePinnedDesignTransform();

  return (
    <View style={[styles.viewport, { backgroundColor }, style]}>
      <View style={[styles.canvas, { backgroundColor, transform }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    alignItems: 'center',
    // Extra space (letterboxing) goes ABOVE the canvas — footer stays at the bottom.
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  canvas: {
    width: DESIGN_W,
    height: DESIGN_H,
    overflow: 'visible',
  },
});
