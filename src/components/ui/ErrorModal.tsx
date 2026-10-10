import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type ErrorModalProps = {
  visible: boolean;
  title?: string;
  message: string;
  tip?: string;
  fallbackNote?: string;
  confirmText?: string;
  secondaryText?: string;
  iconName?: keyof typeof MaterialIcons.glyphMap;
  iconColor?: string;
  iconBgColor?: string;
  onConfirm: () => void;
  onSecondary?: () => void;
};

export function ErrorModal({
  visible,
  title = 'Notice',
  message,
  tip,
  fallbackNote,
  confirmText = 'Continue',
  secondaryText,
  iconName = 'auto-fix-off',
  iconColor = '#F58220',
  iconBgColor = '#FFF7ED',
  onConfirm,
  onSecondary,
}: ErrorModalProps) {
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.9);
      opacityAnim.setValue(0);
    }
  }, [opacityAnim, scaleAnim, visible]);

  if (!visible) return null;

  return (
    <Modal
      animationType="none"
      hardwareAccelerated
      onRequestClose={onConfirm}
      statusBarTranslucent
      transparent
      visible={visible}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.backdrop, { opacity: opacityAnim }]}>
          <Pressable onPress={onConfirm} style={StyleSheet.absoluteFill} />
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}>
          {/* Top Decorative Amber Indicator */}
          <View style={styles.topBarAccent} />

          {/* Icon Badge */}
          <View style={[styles.iconOuterRing, { backgroundColor: iconBgColor }]}>
            <View style={styles.iconInnerRing}>
              <MaterialIcons name={iconName} size={30} color={iconColor} />
            </View>
          </View>

          {/* Title */}
          <Text style={styles.title}>{title}</Text>

          {/* Message */}
          <Text style={styles.message}>{message}</Text>

          {/* Helpful Tip Box */}
          {!!tip && (
            <View style={styles.tipBox}>
              <View style={styles.tipHeader}>
                <MaterialIcons name="lightbulb-outline" size={16} color="#D97706" />
                <Text style={styles.tipTitle}>Helpful Tip</Text>
              </View>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          )}

          {/* Resolution / Fallback Note Box */}
          {!!fallbackNote && (
            <View style={styles.fallbackBox}>
              <View style={styles.fallbackHeader}>
                <MaterialIcons name="check-circle-outline" size={16} color="#16A34A" />
                <Text style={styles.fallbackTitle}>No Disruption</Text>
              </View>
              <Text style={styles.fallbackText}>{fallbackNote}</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.confirmButton,
                pressed && styles.confirmButtonPressed,
              ]}>
              <Text style={styles.confirmButtonText}>{confirmText}</Text>
            </Pressable>

            {!!secondaryText && !!onSecondary && (
              <Pressable
                accessibilityRole="button"
                onPress={onSecondary}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.secondaryButtonPressed,
                ]}>
                <Text style={styles.secondaryButtonText}>{secondaryText}</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
  },
  card: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  topBarAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#F58220',
  },
  iconOuterRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  iconInnerRing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#F58220',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  title: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
  },
  message: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13.5,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 14,
  },
  tipBox: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  tipTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    color: '#B45309',
  },
  tipText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    color: '#78350F',
    lineHeight: 16,
  },
  fallbackBox: {
    width: '100%',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 18,
  },
  fallbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  fallbackTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
    color: '#15803D',
  },
  fallbackText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11.5,
    color: '#166534',
    lineHeight: 16,
  },
  buttonContainer: {
    width: '100%',
    gap: 8,
  },
  confirmButton: {
    width: '100%',
    height: 46,
    backgroundColor: '#F58220',
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#F58220',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  confirmButtonPressed: {
    backgroundColor: '#EA580C',
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  confirmButtonText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  secondaryButton: {
    width: '100%',
    height: 42,
    backgroundColor: 'transparent',
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  secondaryButtonPressed: {
    backgroundColor: '#F9FAFB',
  },
  secondaryButtonText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
    color: '#4B5563',
  },
});
